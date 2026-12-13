import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../i18n';
import type { YearStats } from '../stats/types';
import { PALETTES } from '../ui/theme';
import { ShapeField } from '../ui/Shapes';
import { useNoAnim } from '../ui/Motion';
import { Icon } from '../ui/Icon';
import { ChevronLeft, ChevronRight, Pause, Play, Share2, X } from 'lucide-react';
import { OverlayContext, ReadingContext } from './slides/kit';
import type { SlideCtx, SlideDef, SummaryActions } from './types';

const HOLD_MS = 220;

interface Props {
  stats: YearStats;
  slides: SlideDef[];
  seed: string;
  actions: SummaryActions;
  onExit: () => void;
  onToggleLang: () => void;
  onShareSlide: (def: SlideDef) => void;
  /** Something is open over the story (the share sheet): pause, and leave the keys to it. */
  hold?: boolean;
  startAt?: number;
  /** New stats for the same story (the sample archive switched language): stay on the current slide. */
  keepPlace?: boolean;
  /** Called whenever a slide is shown. */
  onSlide?: (id: string, index: number, total: number) => void;
}

export function StoryPlayer({ stats, slides, seed, actions, onExit, onToggleLang, onShareSlide, hold = false, startAt = 0, keepPlace = false, onSlide }: Props) {
  const { t, f, lang } = useI18n();
  const noAnim = useNoAnim();
  const [index, setIndex] = useState(Math.min(startAt, slides.length - 1));
  const [answered, setAnswered] = useState<Record<string, boolean>>({});
  const [paused, setPaused] = useState(() => new URLSearchParams(location.search).has('pause'));
  const [holding, setHolding] = useState(false);
  const [nav, setNav] = useState({ count: 0, x: 80, y: 50 });
  const frameRef = useRef<HTMLDivElement>(null);
  const fillRef = useRef<HTMLDivElement>(null);
  const elapsed = useRef(0);
  const holdTimer = useRef<number | null>(null);
  const down = useRef<{ x: number; y: number; scroller: Element | null; scrollTop: number } | null>(null);

  const [readingAt, setReadingAt] = useState(-1);
  const reading = readingAt === index;
  const startReading = useCallback(() => setReadingAt(index), [index]);

  const [overlayAt, setOverlayAt] = useState(-1);
  const overlay = overlayAt === index;
  const [frameEl, setFrameEl] = useState<HTMLDivElement | null>(null);
  const setFrame = useCallback((el: HTMLDivElement | null) => {
    frameRef.current = el;
    setFrameEl(el);
  }, []);
  const overlayCtx = useMemo(() => ({ host: frameEl, setOpen: (open: boolean) => setOverlayAt(open ? index : -1) }), [frameEl, index]);

  const def = slides[index];
  const pal = PALETTES[def.palette];
  const rtl = lang === 'he';
  const isAnswered = !!answered[def.id];

  const go = useCallback(
    (to: number, origin?: { x: number; y: number }) => {
      if (to < 0 || to >= slides.length || to === index) return;
      elapsed.current = 0;
      setNav((n) => ({ count: n.count + 1, x: origin?.x ?? (to > index ? (rtl ? 20 : 80) : rtl ? 80 : 20), y: origin?.y ?? 50 }));
      setIndex(to);
    },
    [index, slides.length, rtl],
  );
  const next = useCallback((o?: { x: number; y: number }) => go(index + 1, o), [go, index]);
  const prev = useCallback((o?: { x: number; y: number }) => go(index - 1, o), [go, index]);

  // The slide shown in the last committed render. Updated by the effect below this one,
  // so when new slides arrive the reset effect still sees the previous slide's id.
  const shownId = useRef<string | undefined>(undefined);
  const keepPlaceRef = useRef(keepPlace);
  keepPlaceRef.current = keepPlace;
  useEffect(() => {
    if (keepPlaceRef.current && shownId.current) {
      const at = slides.findIndex((s) => s.id === shownId.current);
      if (at >= 0) {
        setIndex(at);
        return;
      }
    }
    setIndex(Math.min(startAt, slides.length - 1));
    setAnswered({});
    elapsed.current = 0;
  }, [slides, startAt]);
  useEffect(() => {
    shownId.current = slides[index]?.id;
  });
  const onSlideRef = useRef(onSlide);
  onSlideRef.current = onSlide;
  useEffect(() => {
    const d = slides[index];
    if (d) onSlideRef.current?.(d.id, index, slides.length);
  }, [index, slides]);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = now - last;
      last = now;
      const d = slides[index];
      const waiting = d.interactive && !answered[d.id];
      const running = !paused && !reading && !overlay && !hold && !holding && !waiting && document.visibilityState === 'visible';
      if (running && Number.isFinite(d.duration)) elapsed.current += dt;
      const ratio = Number.isFinite(d.duration) ? Math.min(1, elapsed.current / d.duration) : 1;
      if (fillRef.current) fillRef.current.style.transform = `scaleX(${waiting ? 0 : ratio})`;
      if (ratio >= 1 && Number.isFinite(d.duration) && index < slides.length - 1) {
        elapsed.current = 0;
        next();
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [index, slides, paused, reading, overlay, hold, holding, answered, next]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (overlay || hold) return;
      const fwd = rtl ? 'ArrowLeft' : 'ArrowRight';
      const back = rtl ? 'ArrowRight' : 'ArrowLeft';
      if (e.key === fwd) next();
      else if (e.key === back) prev();
      else if (e.key === ' ') {
        e.preventDefault();
        setPaused((p) => !p);
      } else if (e.key === 'Escape') onExit();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, prev, onExit, rtl, overlay, hold]);

  const isUi = (el: EventTarget | null) => el instanceof Element && !!el.closest('button, a, input, select, [data-interactive]');

  const onPointerDown = (e: React.PointerEvent) => {
    if (isUi(e.target)) return;
    const scroller = e.target instanceof Element ? e.target.closest('[data-scroll]') : null;
    down.current = { x: e.clientX, y: e.clientY, scroller, scrollTop: scroller?.scrollTop ?? 0 };
    holdTimer.current = window.setTimeout(() => setHolding(true), HOLD_MS);
  };
  const onPointerUp = (e: React.PointerEvent) => {
    if (holdTimer.current) clearTimeout(holdTimer.current);
    const d = down.current;
    down.current = null;
    if (holding) {
      setHolding(false);
      return;
    }
    if (!d || isUi(e.target)) return;
    if (Math.abs(e.clientY - d.y) > 10 || Math.abs(e.clientX - d.x) > 10) return;
    if (d.scroller && Math.abs(d.scroller.scrollTop - d.scrollTop) > 2) return;
    const rect = frameRef.current!.getBoundingClientRect();
    const rx = (e.clientX - rect.left) / rect.width;
    const ry = ((e.clientY - rect.top) / rect.height) * 100;
    const isBack = rtl ? rx > 0.7 : rx < 0.3;
    if (isBack) prev({ x: rx * 100, y: ry });
    else next({ x: rx * 100, y: ry });
  };
  const onPointerCancel = () => {
    if (holdTimer.current) clearTimeout(holdTimer.current);
    setHolding(false);
    down.current = null;
  };

  const ctx: SlideCtx = useMemo(
    () => ({
      s: stats,
      t,
      f,
      lang,
      pal,
      answered: isAnswered,
      answer: () => setAnswered((a) => ({ ...a, [def.id]: true })),
      seed,
      isCard: false,
      actions: def.id === 'summary' ? actions : undefined,
    }),
    [stats, t, f, lang, pal, isAnswered, def.id, seed, actions],
  );

  const btn = 'grid h-9 min-w-9 place-items-center rounded-full border-0 px-2.5 text-[13px] font-bold backdrop-blur-md transition-transform active:scale-95';

  return (
    <div className="fixed inset-0 flex items-center justify-center overflow-hidden" style={{ background: '#0e0a1f' }}>
      <motion.div className="absolute inset-0" animate={{ backgroundColor: pal.bg }} transition={{ duration: 0.8 }} style={{ opacity: 0.35 }} />

      <button
        aria-label="previous"
        className="absolute top-1/2 z-10 hidden h-12 w-12 -translate-y-1/2 rounded-full border-0 bg-white/10 text-2xl text-white backdrop-blur md:block"
        style={{ [rtl ? 'right' : 'left']: 'max(16px, calc(50% - 340px))' }}
        onClick={() => prev()}
      >
        <Icon as={rtl ? ChevronRight : ChevronLeft} className="mx-auto" />
      </button>
      <button
        aria-label="next"
        className="absolute top-1/2 z-10 hidden h-12 w-12 -translate-y-1/2 rounded-full border-0 bg-white/10 text-2xl text-white backdrop-blur md:block"
        style={{ [rtl ? 'left' : 'right']: 'max(16px, calc(50% - 340px))' }}
        onClick={() => next()}
      >
        <Icon as={rtl ? ChevronLeft : ChevronRight} className="mx-auto" />
      </button>

      <div
        ref={setFrame}
        className="frame relative h-[100dvh] w-full overflow-clip md:aspect-[9/16] md:h-[min(94dvh,960px)] md:w-auto md:rounded-[28px] md:shadow-2xl"
        style={{ color: pal.ink }}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onPointerLeave={onPointerCancel}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div className="absolute inset-0 z-0">
        <AnimatePresence initial={false}>
          <motion.div
            key={nav.count}
            className="absolute inset-0"
            style={{ background: pal.bg, zIndex: nav.count + 1 }}
            initial={noAnim ? { opacity: 0 } : { clipPath: `circle(0% at ${nav.x}% ${nav.y}%)` }}
            animate={noAnim ? { opacity: 1 } : { clipPath: `circle(150% at ${nav.x}% ${nav.y}%)` }}
            exit={{ opacity: 1, transition: { duration: 0.75 } }}
            transition={{ duration: noAnim ? 0.2 : 0.75, ease: [0.65, 0, 0.35, 1] }}
          />
        </AnimatePresence>
        </div>

        <ShapeField seed={index * 7 + 3} pal={pal} dim={def.id === 'summary' || def.interactive} />
        <div className="grain" />

        <AnimatePresence mode="wait">
          <motion.div
            key={`${def.id}-${index}`}
            className="absolute inset-0 z-[2]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, scale: noAnim ? 1 : 0.97, transition: { duration: 0.18 } }}
            transition={{ duration: 0.2, delay: noAnim ? 0 : 0.12 }}
            aria-live="polite"
          >
            <ReadingContext.Provider value={startReading}>
              <OverlayContext.Provider value={overlayCtx}>{def.render(ctx)}</OverlayContext.Provider>
            </ReadingContext.Provider>
          </motion.div>
        </AnimatePresence>

        <div className="absolute inset-x-0 top-0 z-[5] px-[3cqw] pt-[2.4cqw]" dir={rtl ? 'rtl' : 'ltr'}>
          <div className="flex gap-[1cqw]">
            {slides.map((s, i) => (
              <div key={s.id} className="h-[0.8cqw] min-h-[3px] flex-1 overflow-hidden rounded-full" style={{ background: `${pal.ink}40` }}>
                <div
                  ref={i === index ? fillRef : undefined}
                  className="h-full w-full rounded-full"
                  style={{
                    background: pal.ink,
                    transformOrigin: rtl ? 'right' : 'left',
                    transform: `scaleX(${i < index ? 1 : 0})`,
                  }}
                />
              </div>
            ))}
          </div>
          <div className="mt-[2.4cqw] flex items-center gap-2" data-interactive>
            <span className="kicker me-auto flex min-w-0 items-center gap-[0.35em] whitespace-nowrap text-[max(11px,2.8cqw)] opacity-80">
              <span className={`truncate ${def.card || def.quiz ? '@max-[28rem]:hidden' : ''}`}>{t.appName} ·</span>
              <span className="shrink-0">{f.year(stats.year)}</span>
              {stats.meta.isDemo && <span className="truncate">· {t.common.demoBadge}</span>}
            </span>
            {(def.card || def.quiz) && (
              <button className={`${btn} gap-1.5`} style={{ background: `${pal.ink}22`, color: pal.ink }} onClick={() => onShareSlide(def)} title={t.common.share} aria-label={t.common.share}>
                <span className="flex items-center gap-1.5 whitespace-nowrap">
                  <Icon as={Share2} className="text-[15px]" />
                  <span className="@max-[22rem]:hidden">{t.common.share}</span>
                </span>
              </button>
            )}
            <button
              className={btn}
              style={{ background: `${pal.ink}22`, color: pal.ink }}
              onClick={() => {
                if (paused || reading) {
                  setPaused(false);
                  setReadingAt(-1);
                } else setPaused(true);
              }}
              aria-label={paused || reading ? t.common.play : t.common.pause}
            >
              <Icon as={paused || reading ? Play : Pause} className="text-[15px]" />
            </button>
            <button className={btn} style={{ background: `${pal.ink}22`, color: pal.ink }} onClick={onToggleLang} aria-label={t.common.languageName} title={t.common.languageName} lang={t.common.languageTag}>
              {t.common.language}
            </button>
            <button className={btn} style={{ background: `${pal.ink}22`, color: pal.ink }} onClick={onExit} aria-label={t.common.close}>
              <Icon as={X} className="text-[16px]" />
            </button>
          </div>
        </div>

        {holding && !def.interactive && def.id !== 'summary' && (
          <div className="pointer-events-none absolute inset-x-0 bottom-[3cqh] z-[5] flex justify-center text-[4cqw] opacity-70">
            <Icon as={Pause} />
          </div>
        )}
      </div>
    </div>
  );
}
