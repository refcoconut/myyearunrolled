import { motion } from 'motion/react';
import { useState } from 'react';
import { variant } from '../../i18n';
import { incompleteNote } from '../../i18n/incomplete';
import type { SlideCtx, SlideDef } from '../types';
import { Count, Pop, Rise, Words } from '../../ui/Motion';
import { Avatar, PostCard } from '../../ui/Post';
import { Sticker } from '../../ui/Shapes';
import { MonthBars, RadialClock, SplitBar, YearBars, YearCalendar } from '../../ui/charts';
import { Chip, Scroll, Slide, Small, firstName, fit, leadWith, signedPct } from './kit';

function Intro({ s, t, f, lang, pal, seed, isCard }: SlideCtx) {
  const yearLabel = s.year === 'all' ? t.common.allTime : String(s.year);
  const name = firstName(s.meta.displayName, s.meta.handle);
  // Said before any number, and only here: a shared card does not carry it.
  const missing = isCard ? null : incompleteNote(s.meta, t, lang);
  return (
    <Slide center>
      <Pop rotate={-4}>
        <Avatar size="30cqw" ring={pal.accent} />
      </Pop>
      <Rise delay={0.25} className="display num mt-[3cqh]" style={{ color: pal.accent, fontSize: fit(yearLabel, 32, 88, 0.6) }}>
        {yearLabel}
      </Rise>
      <div className="display mt-[2cqh] text-[11cqw]">
        <Words text={t.intro.hello(name)} delay={0.6} />
      </div>
      <Rise delay={1.1} className="mt-[2.4cqh] max-w-[80cqw] text-[5.2cqw] font-medium leading-snug">
        {s.year === 'all' ? t.intro.allTime : variant(t.intro.lines, seed)}
      </Rise>
      {s.range.partial && (
        <Rise delay={1.4} className="mt-[1.5cqh] text-[3.4cqw] opacity-75">
          {t.intro.partial(f.day(s.range.endKey, true))}
        </Rise>
      )}
      {missing && (
        <Rise delay={1.6} className="mt-[1.5cqh] max-w-[84cqw] rounded-[3cqw] bg-white/10 px-[4cqw] py-[1.6cqh] text-[3.4cqw] font-medium leading-snug" as="p">
          {missing}
        </Rise>
      )}
      {!isCard && (
        <motion.div
          className="kicker absolute bottom-[6cqh] text-[3.2cqw]"
          animate={{ opacity: [0.35, 1, 0.35] }}
          transition={{ duration: 2, repeat: Infinity }}
        >
          {t.intro.start}
        </motion.div>
      )}
    </Slide>
  );
}

function Total({ s, t, f, pal }: SlideCtx) {
  const yearLabel = s.year === 'all' ? 'all' : String(s.year);
  const num = f.n(s.totals.all);
  const change = s.changePct;
  let line: string | null = null;
  if (change != null && s.prev) {
    const prevY = String(s.prev.year);
    // A year still running is compared with the same dates of the year before (see computeYear).
    const so = s.range.partial;
    if (Math.abs(change) < 5) line = so ? t.total.flatSoFar(prevY) : t.total.flat(prevY);
    else if (change > 0) line = (so ? t.total.upSoFar : t.total.up)(f.pct(change), prevY);
    else line = (so ? t.total.downSoFar : t.total.down)(f.pct(-change), prevY);
  }
  const perDay = s.perDay >= 1 ? f.n(s.perDay, 1) : null;
  return (
    <Slide className="justify-center">
      <Rise className="kicker text-[4.4cqw] opacity-85">{t.total.kicker(yearLabel)}</Rise>
      <div className="display num mt-[1cqh]" style={{ color: pal.accent, fontSize: fit(num, 38, 88, 0.64) }}>
        <Count to={s.totals.all} format={(n) => f.n(n)} delay={0.2} />
      </div>
      <Rise delay={0.5} className="display text-[11cqw]">
        {t.total.unit}
      </Rise>
      {change != null && Math.abs(change) >= 5 && (
        <Pop delay={1.4} rotate={change > 0 ? -10 : 8} className="absolute end-[5cqw] top-[16cqh]">
          <Sticker kind="star" color={pal.accent2} size="34cqw">
            <span className="display num text-[8.4cqw]" style={{ color: pal.bg }}>
              {signedPct(change, f.pct)}
            </span>
          </Sticker>
        </Pop>
      )}
      <div className="mt-[4cqh] space-y-[1.6cqh] text-[5cqw] font-medium leading-snug">
        {line && <Rise delay={1.6}>{line}</Rise>}
        {perDay && <Rise delay={2}>{t.total.perDay(perDay)}</Rise>}
        {s.yearRank && s.yearRank.of >= 3 && (
          <Rise delay={2.4} className="font-bold" style={{ color: pal.accent }}>
            {s.yearRank.rank === 1 ? t.total.rank1 : t.total.rank(f.n(s.yearRank.rank), f.n(s.yearRank.of))}
          </Rise>
        )}
      </div>
    </Slide>
  );
}

function Breakdown({ s, t, f, pal }: SlideCtx) {
  const k = s.totals;
  const mix = (a: string, b: string, p: number) => `color-mix(in srgb, ${a} ${p}%, ${b})`;
  const parts = [
    { key: 'reply', label: t.common.kinds.reply, n: k.reply, color: pal.accent },
    { key: 'original', label: t.common.kinds.original, n: k.original, color: pal.accent2 },
    { key: 'repost', label: t.common.kinds.repost, n: k.repost, color: pal.ink },
    { key: 'quote', label: t.common.kinds.quote, n: k.quote, color: mix(pal.accent, pal.bg, 55) },
    { key: 'thread', label: t.common.kinds.thread, n: k.thread, color: mix(pal.accent2, pal.bg, 55) },
  ];
  const total = k.all || 1;
  const top = parts.slice(0, 3).sort((a, b) => b.n - a.n)[0];
  const share = top.n / total;
  const line =
    share < 0.42 ? t.breakdown.balanced : top.key === 'reply' ? t.breakdown.reply(f.pct(share * 100)) : top.key === 'original' ? t.breakdown.original(f.pct(share * 100)) : t.breakdown.repost(f.pct(share * 100));
  return (
    <Slide className="justify-center">
      <div className="display mb-[5cqh] text-[13cqw]">
        <Words text={t.breakdown.title} />
      </div>
      <SplitBar parts={parts} pal={pal} />
      <Rise delay={1} className="mt-[5cqh] text-[6cqw] font-bold leading-tight">
        {line}
      </Rise>
      {s.threads > 0 && (
        <Rise delay={1.5} className="mt-[2cqh] text-[4.4cqw] font-medium opacity-90">
          {t.breakdown.threads(f.n(s.threads))}
        </Rise>
      )}
    </Slide>
  );
}

function QuizMonth({ s, t, f, pal, answered, answer, isCard, cardVariant }: SlideCtx) {
  const [picked, setPicked] = useState<number | null>(null);
  // As a card: the question (for friends to guess) or the answer. In the story: after a pick.
  const reveal = isCard ? cardVariant !== 'question' : answered;
  const peak = s.peakMonth ?? 0;
  const pick = (m: number) => {
    if (reveal) return;
    setPicked(m);
    answer();
  };
  return (
    <Slide>
      <Rise className="kicker text-[3.6cqw]" style={{ color: pal.accent }}>
        {t.quizMonth.kicker}
      </Rise>
      <div className="display mt-[1.4cqh] text-[10cqw]">
        <Words text={isCard ? t.quizMonth.shareQ : t.quizMonth.q} />
      </div>
      <div className="mt-auto">
        <MonthBars months={s.months} pal={pal} hidden={!reveal} highlight={reveal ? peak : null} picked={picked} onPick={reveal ? undefined : pick} height="42cqh" />
        <div className="mt-[3cqh] min-h-[14cqh]">
          {!reveal && isCard ? (
            <div className="display text-center text-[7cqw]" style={{ color: pal.accent }}>
              {t.common.guess}
            </div>
          ) : !reveal ? (
            <motion.div className="kicker text-center text-[3.4cqw] opacity-80" animate={{ opacity: [0.4, 1, 0.4] }} transition={{ duration: 1.8, repeat: Infinity }}>
              {t.quizMonth.hint}
            </motion.div>
          ) : (
            <>
              {picked != null && (
                <Rise className="display text-[7.4cqw]" style={{ color: picked === peak ? pal.accent : pal.accent2 }}>
                  {picked === peak ? t.quizMonth.right : t.quizMonth.wrong(f.month(peak))}
                </Rise>
              )}
              <Rise delay={0.3} className="mt-[1.2cqh] text-[5cqw] font-bold">
                {t.quizMonth.reveal(f.month(peak), f.n(s.months[peak]))}
              </Rise>
            </>
          )}
        </div>
      </div>
    </Slide>
  );
}

function Calendar({ s, t, f, pal }: SlideCtx) {
  return (
    <Slide>
      <div className="display text-[10cqw]">
        <Words text={s.calendar ? t.calendar.title : t.calendar.allTitle} />
      </div>
      <div className="mt-[2.6cqh]">
        {s.calendar ? (
          <YearCalendar year={s.calendar.year} counts={s.calendar.counts} max={s.calendar.max} pal={pal} highlight={s.busiestDay?.key} cols={4} />
        ) : (
          <YearBars perYear={s.perYear} pal={pal} />
        )}
      </div>
      <div className="mt-auto space-y-[1cqh] pt-[2cqh] text-[4.2cqw] font-medium leading-snug">
        <Rise delay={1.2}>
          <b style={{ color: pal.accent }}>{t.calendar.active(f.n(s.activeDays), f.n(s.range.days))}</b>
        </Rise>
        {s.streak && s.streak.length > 1 && <Rise delay={1.6}>{t.calendar.streak(f.n(s.streak.length))}</Rise>}
        {s.silence && <Rise delay={2}>{t.calendar.silence(f.n(s.silence.length), f.dayRange(s.silence.startKey, s.silence.endKey, s.year === 'all'))}</Rise>}
      </div>
    </Slide>
  );
}

function Busiest({ s, t, f, pal, cardPost }: SlideCtx) {
  const b = s.busiestDay!;
  const label = f.day(b.key, s.year === 'all');
  return (
    <Slide>
      <Rise className="kicker text-[4cqw] opacity-85">{t.busiest.kicker}</Rise>
      <div className="display mt-[1cqh]" style={{ color: pal.accent, fontSize: fit(label, 24, 86, 0.58) }}>
        <Words text={label} delay={0.2} />
      </div>
      <Rise delay={0.6} className="mt-[1.4cqh] text-[6cqw] font-bold">
        {t.busiest.count(f.n(b.count))}
      </Rise>
      <Rise delay={1} className="mt-[3cqh] text-[4cqw] font-semibold opacity-80">
        {t.busiest.q}
      </Rise>
      <Scroll className="mt-[1.6cqh]" hint={t.common.scrollMore}>
        <div className="space-y-[1.6cqh] pb-[2cqh]">
          {leadWith(b.posts, cardPost).map((p, i) => (
            <Rise key={p.id} delay={i < 2 ? 1.3 + i * 0.4 : 0}>
              <PostCard post={p} pal={pal} size="sm" clamp={6} showPhoto={i === 0} />
            </Rise>
          ))}
        </div>
      </Scroll>
    </Slide>
  );
}

function Clock({ s, t, f, pal }: SlideCtx) {
  const ct = t.clock.types[s.chronotype ?? 'primeTime'];
  const fontClass = s.chronotype === 'nightOwl' || s.chronotype === 'vampire' ? 'font-glitch' : s.chronotype === 'earlyBird' ? 'font-bubbles' : 'display';
  return (
    <Slide>
      <Rise className="kicker text-[4cqw] opacity-85">{t.clock.title}</Rise>
      <div className={`${fontClass} mt-[1cqh] leading-[0.95]`} style={{ color: pal.accent, fontSize: fit(ct.name, 15, 86, 0.6) }}>
        <Words text={ct.name} delay={0.2} />
      </div>
      <Rise delay={0.6} className="mt-[1cqh] text-[4.6cqw] font-medium">
        {ct.line}
      </Rise>
      <div className="mx-auto my-[2cqh] aspect-square w-[66cqw]">
        <RadialClock hours={s.hours} pal={pal} peak={s.peakHour} />
      </div>
      <div className="mt-auto flex flex-wrap gap-[2cqw]">
        {s.peakHour != null && (
          <Chip bg={pal.accent2} color={pal.bg}>
            {t.clock.peak(f.hour(s.peakHour))}
          </Chip>
        )}
        {s.peakWeekday != null && (
          <Chip bg={pal.soft} color={pal.ink}>
            {t.clock.weekday(f.weekday(s.peakWeekday))}
          </Chip>
        )}
      </div>
      {s.lateNight > 0 && (
        <Rise delay={2.4} className="mt-[1.8cqh] text-[4.2cqw] font-semibold">
          {t.clock.lateNight(f.n(s.lateNight))}
        </Rise>
      )}
    </Slide>
  );
}

export const BASIC_SLIDES: SlideDef[] = [
  { id: 'intro', palette: 'grape', duration: 6000, card: true, enabled: () => true, render: (c) => <Intro {...c} /> },
  { id: 'total', palette: 'lemon', duration: 7500, card: true, enabled: (s) => s.totals.all > 0, render: (c) => <Total {...c} /> },
  { id: 'breakdown', palette: 'navy', duration: 7500, card: true, enabled: (s) => s.totals.all >= 10, render: (c) => <Breakdown {...c} /> },
  {
    id: 'quiz-month',
    palette: 'butter',
    duration: 4500,
    interactive: true,
    quiz: true,
    // Only with one clear answer: no tie for the top month.
    enabled: (s) => s.year !== 'all' && s.peakMonth != null && s.months.filter((n) => n > 0).length >= 3 && s.months.filter((n) => n === s.months[s.peakMonth!]).length === 1,
    render: (c) => <QuizMonth {...c} />,
  },
  { id: 'calendar', palette: 'forest', duration: 8000, card: true, enabled: (s) => s.activeDays >= 5, render: (c) => <Calendar {...c} /> },
  {
    id: 'busiest',
    palette: 'hot',
    duration: 8500,
    card: true,
    posts: (s) => s.busiestDay?.posts ?? [],
    enabled: (s) => !!s.busiestDay && s.busiestDay.count >= 3,
    render: (c) => <Busiest {...c} />,
  },
  { id: 'clock', palette: 'ink', duration: 8000, card: true, enabled: (s) => s.totals.all >= 10, render: (c) => <Clock {...c} /> },
];

export { Small };
