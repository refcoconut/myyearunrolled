import { motion } from 'motion/react';
import { showEmoji } from '../../i18n';
import type { SlideCtx, SlideDef } from '../types';
import { Count, Pop, Rise, Words, useNoAnim } from '../../ui/Motion';
import { Avatar, PostCard } from '../../ui/Post';
import { Sticker } from '../../ui/Shapes';
import { MonthBars } from '../../ui/charts';
import { Ban, BarChart3, Bookmark, Images, RotateCcw, Search, Share2, VolumeX } from 'lucide-react';
import { Icon } from '../../ui/Icon';
import { Scroll, Slide, Small, fit, signedPct } from './kit';

function Grok({ s, t, f, pal }: SlideCtx) {
  const g = s.grok!;
  const growth = g.prev ? ((g.count - g.prev) / g.prev) * 100 : null;
  return (
    <Slide>
      <Rise className="kicker text-[4.4cqw] opacity-85">{t.grok.kicker}</Rise>
      <div className="display num mt-[1cqh]" style={{ color: pal.accent, fontSize: fit(f.n(g.count), 34, 88, 0.64) }}>
        <Count to={g.count} format={(n) => f.n(n)} />
      </div>
      <Rise delay={0.4} className="display text-[9.4cqw]">
        {t.grok.count}
      </Rise>
      {growth != null && Math.abs(growth) >= 5 && (
        <Rise delay={1} className="mt-[2cqh] text-[5cqw] font-bold">
          {s.range.partial
            ? growth > 0
              ? t.grok.upSoFar(f.pct(growth))
              : t.grok.downSoFar(f.pct(-growth))
            : growth > 0
              ? t.grok.up(f.pct(growth))
              : t.grok.down(f.pct(-growth))}
        </Rise>
      )}
      {g.peakMonth != null && (
        <Rise delay={1.3} className="mt-[1cqh] text-[4.6cqw] font-medium">
          {t.grok.peak(f.month(g.peakMonth))}
        </Rise>
      )}
      {s.year !== 'all' && (
        <div className="mt-auto">
          <MonthBars months={g.months} pal={pal} highlight={g.peakMonth} height="22cqh" />
        </div>
      )}
    </Slide>
  );
}

function Notes({ s, t, f, pal }: SlideCtx) {
  const n = s.notes!;
  return (
    <Slide className="justify-center">
      <div className="display text-[12cqw]">
        <Words text={t.notes.kicker} />
      </div>
      <div className="mt-[5cqh] grid grid-cols-2 gap-[5cqw]">
        {[
          { v: n.written, l: t.notes.written, c: pal.accent },
          { v: n.rated, l: t.notes.rated, c: pal.accent2 },
        ].map((x, i) => (
          <Rise key={i} delay={0.4 + i * 0.3}>
            <div className="display num text-[22cqw]" style={{ color: x.c }}>
              <Count to={x.v} format={(v) => f.n(v)} delay={0.4 + i * 0.3} />
            </div>
            <div className="text-[4.6cqw] font-bold">{x.l}</div>
          </Rise>
        ))}
      </div>
      {n.helpfulPct != null && n.rated >= 3 && (
        <Rise delay={1.4} className="mt-[4cqh] text-[5cqw] font-bold">
          {t.notes.helpful(f.pct(n.helpfulPct))}
        </Rise>
      )}
      <Rise delay={1.8} className="mt-[1.4cqh] text-[4.4cqw] font-medium opacity-90">
        {t.notes.line}
      </Rise>
    </Slide>
  );
}

function Defense({ s, t, f, pal }: SlideCtx) {
  const d = s.defense!;
  return (
    <Slide>
      <div className="font-glitch text-[8.6cqw] leading-[1.05]" style={{ color: pal.accent }}>
        <Words text={t.defense.kicker} />
      </div>
      <div className="flex flex-1 flex-col justify-center">
        <div className="display num" style={{ fontSize: fit(f.n(d.blocks), 36, 88, 0.64) }}>
          <Count to={d.blocks} format={(n) => f.n(n)} delay={0.6} />
        </div>
        <Rise delay={0.9} className="flex items-center gap-[2cqw] text-[6.4cqw] font-black">
          <Icon as={Ban} /> {t.defense.blocks}
        </Rise>
        {d.mutes > 0 && (
          <Rise delay={1.3} className="mt-[3cqh] flex items-center gap-[2cqw] text-[6cqw] font-bold">
            <span className="num" style={{ color: pal.accent2 }}>
              {f.n(d.mutes)}
            </span>
            <Icon as={VolumeX} /> {t.defense.mutes}
          </Rise>
        )}
        {s.network && (
          <Rise delay={1.7} className="num mt-[3cqh] text-[4cqw] font-semibold opacity-90">
            {t.defense.network(f.n(s.network.followers), f.n(s.network.following), f.n(s.network.mutuals))}
          </Rise>
        )}
      </div>
      <Small>{t.defense.note}</Small>
    </Slide>
  );
}

function ThenNow({ s, t, f, pal }: SlideCtx) {
  const p = s.prev!;
  const pName = (code: string | null) => (code ? t.persona.types[code]?.name ?? code : null);
  // While this year is still running, its counts are set against the same dates of the year before,
  // not against all of it (see computeYear).
  const same = s.range.partial;
  const prevLikes = same ? s.likesGiven?.prev ?? null : p.likesGiven;
  const rows: { label: string; a: string | null; b: string | null }[] = [
    { label: t.thenNow.posts, a: f.n(same ? p.allSame : p.all), b: f.n(s.totals.all) },
    {
      label: t.thenNow.replyShare,
      a: p.written ? f.pct((p.reply / p.written) * 100) : null,
      b: s.totals.written ? f.pct((s.totals.reply / s.totals.written) * 100) : null,
    },
    { label: t.thenNow.peakHour, a: p.peakHour != null ? f.hour(p.peakHour) : null, b: s.peakHour != null ? f.hour(s.peakHour) : null },
    { label: t.thenNow.topPerson, a: p.topPerson ? `@${p.topPerson}` : null, b: s.people[0] ? `@${s.people[0].handle}` : null },
    { label: t.thenNow.word, a: p.wordOfYear, b: s.words.wordOfYear },
    { label: t.thenNow.likes, a: prevLikes ? f.n(prevLikes) : null, b: s.likesGiven ? f.n(s.likesGiven.count) : null },
    { label: t.thenNow.persona, a: pName(p.persona), b: pName(s.persona?.code ?? null) },
  ].filter((r) => r.a && r.b);
  const cols = 'grid grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1fr)] items-center gap-x-[2.4cqw]';
  const size = (v: string, max: number) => fit(v.split(/\s+/).reduce((a, b) => ([...b].length > [...a].length ? b : a), ''), max, 25, 0.6, 3.2);
  return (
    <Slide>
      <div className="display text-[11cqw]">
        <Words text={t.thenNow.title(String(p.year), String(s.year))} />
      </div>
      <div className={`${cols} mt-[3cqh] pb-[1cqh]`}>
        <div />
        <div className="kicker text-center text-[3.6cqw] opacity-70">{p.year}</div>
        <div className="kicker text-center text-[3.6cqw]" style={{ color: pal.accent }}>
          {s.year}
        </div>
      </div>
      <div className="space-y-[1.1cqh]">
        {rows.map((r, i) => (
          <Rise key={r.label} delay={0.5 + i * 0.2} className={`${cols} border-t pt-[1.1cqh]`} style={{ borderColor: `${pal.ink}26` }}>
            <div className="text-[3.4cqw] font-bold leading-tight opacity-70">{r.label}</div>
            <bdi className="block text-center font-semibold leading-tight opacity-80 [overflow-wrap:anywhere]" style={{ fontSize: size(r.a!, 4.8) }}>
              {r.a}
            </bdi>
            <bdi className="block text-center font-black leading-tight [overflow-wrap:anywhere]" style={{ color: pal.accent, fontSize: size(r.b!, 5.4) }}>
              {r.b}
            </bdi>
          </Rise>
        ))}
      </div>
      {same && (
        <Rise delay={0.6 + rows.length * 0.2} className="mt-[2cqh] text-[3.2cqw] font-medium leading-snug opacity-70" as="p">
          {t.thenNow.sameDates(f.day(s.range.endKey))}
        </Rise>
      )}
    </Slide>
  );
}

function Bookends({ s, t, f, pal }: SlideCtx) {
  return (
    <Slide>
      <Scroll hint={t.common.scrollMore}>
        <Rise className="kicker text-[4cqw]" style={{ color: pal.accent }}>
          {s.year === 'all' ? t.bookends.firstAll : t.bookends.first}
        </Rise>
        <Rise delay={0.3} className="mt-[1.4cqh]">
          <PostCard post={s.firstPost!} pal={pal} clamp={6} />
        </Rise>
        {s.lastPost && (
          <>
            <Rise delay={1.4} className="kicker mt-[4cqh] text-[4cqw]" style={{ color: pal.accent2 }}>
              {t.bookends.last}
            </Rise>
            <Rise delay={1.7} className="mt-[1.4cqh] pb-[2cqh]">
              <PostCard post={s.lastPost} pal={pal} clamp={6} />
            </Rise>
          </>
        )}
      </Scroll>
      <span className="sr-only">{f.date(s.firstPost!.ts, true)}</span>
    </Slide>
  );
}

function Searches({ s, t, f, pal }: SlideCtx) {
  const sr = s.searches!;
  const list = s.year === 'all' ? sr.all : sr.inYear;
  const earlier = s.year === 'all' ? [] : sr.earlier;
  return (
    <Slide>
      <Rise className="kicker flex items-center gap-[1.6cqw] text-[4.4cqw] opacity-85">
        <Icon as={Search} /> {t.searches.kicker}
      </Rise>
      <div className="display mt-[1.4cqh] text-[10cqw]" style={{ color: pal.accent }}>
        <Words text={s.year === 'all' ? t.searches.allTitle : t.searches.title(list.length, f.n(list.length))} />
      </div>
      <Scroll className="mt-[3cqh]" hint={t.common.scrollMore}>
        <div className="space-y-[1.6cqw] pb-[2cqh]">
          {list.map((x, i) => (
            <Rise key={x.query + i} delay={0.6 + Math.min(i, 6) * 0.12} className="flex items-center gap-[3cqw] rounded-[3.4cqw] p-[3.2cqw]" style={{ background: i === 0 ? pal.accent : pal.soft, color: i === 0 ? pal.bg : pal.ink }}>
              <Icon as={Bookmark} className="text-[4.4cqw]" />
              <bdi className="min-w-0 flex-1 text-[4.6cqw] font-black leading-snug [overflow-wrap:anywhere]">{x.query}</bdi>
              {x.ts != null && <span className="num shrink-0 text-[3cqw] font-bold opacity-75">{f.date(x.ts, true)}</span>}
            </Rise>
          ))}
          {earlier.length > 0 && (
            <>
              <div className="pt-[2cqh] text-[3.4cqw] font-bold opacity-75">{t.searches.earlier}</div>
              {earlier.map((x, i) => (
                <div key={x.query + i} className="flex items-center gap-[3cqw] rounded-[3.4cqw] p-[2.6cqw] opacity-80" style={{ background: pal.soft }}>
                  <Icon as={Bookmark} className="text-[3.8cqw]" />
                  <bdi className="min-w-0 flex-1 text-[3.8cqw] font-bold leading-snug [overflow-wrap:anywhere]">{x.query}</bdi>
                  {x.ts != null && <span className="num shrink-0 text-[2.8cqw] font-bold opacity-75">{f.date(x.ts, true)}</span>}
                </div>
              ))}
            </>
          )}
        </div>
      </Scroll>
      <Small className="mt-[1.2cqh]">{t.searches.note}</Small>
    </Slide>
  );
}

function Confetti({ pal }: { pal: SlideCtx['pal'] }) {
  const noAnim = useNoAnim();
  if (noAnim) return null;
  const colors = [pal.accent, pal.accent2, pal.ink];
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {Array.from({ length: 46 }, (_, i) => {
        const x = (i * 37) % 100;
        const delay = 3.3 + ((i * 13) % 10) / 20;
        return (
          <motion.div
            key={i}
            className="absolute top-0"
            style={{ left: `${x}%`, width: '2.2cqw', height: i % 3 ? '3.6cqw' : '2.2cqw', background: colors[i % 3], borderRadius: i % 4 === 0 ? '50%' : '0.4cqw' }}
            initial={{ y: '-10cqh', rotate: 0, opacity: 0 }}
            animate={{ y: '110cqh', rotate: 360 + i * 40, opacity: [0, 1, 1, 0.8] }}
            transition={{ delay, duration: 2.6 + (i % 5) * 0.3, ease: 'easeIn' }}
          />
        );
      })}
    </div>
  );
}

function Persona({ s, t, pal, isCard }: SlideCtx) {
  const p = s.persona!;
  const info = t.persona.types[p.code];
  const letters = p.code.split('');
  const colors = [pal.accent, pal.accent2, pal.ink, pal.accent];
  const base = isCard ? 0 : 1.1;
  return (
    <Slide center>
      <Rise className="kicker text-[4.4cqw] opacity-85">{t.persona.kicker}</Rise>
      {!isCard && (
        <motion.div className="mt-[1cqh] text-[5cqw] font-bold" initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 1, 0] }} transition={{ duration: 1.4, times: [0, 0.2, 0.7, 1] }}>
          {t.persona.drum}
        </motion.div>
      )}
      <div className="mt-[2cqh] flex gap-[2.4cqw]" dir="ltr">
        {letters.map((L, i) => (
          <div key={i} className="flex flex-col items-center">
            <Pop delay={base + i * 0.45} rotate={i % 2 ? 8 : -8}>
              <Sticker kind={(['star', 'flower', 'circle', 'blob'] as const)[i]} color={colors[i]} size="19cqw">
                <span className="display text-[10cqw]" style={{ color: pal.bg }}>
                  {L}
                </span>
              </Sticker>
            </Pop>
            <Rise delay={base + i * 0.45 + 0.2} className="mt-[1cqh] text-[3cqw] font-bold opacity-85">
              {t.persona.axes[L]}
            </Rise>
          </div>
        ))}
      </div>
      <div className="display mt-[5cqh] leading-[0.95]" style={{ color: pal.accent, fontSize: fit(info.name, 14, 86, 0.55) }}>
        <Words text={info.name} delay={base + 2.2} stagger={0.1} />
      </div>
      <Rise delay={base + 2.9} className="mt-[2.4cqh] max-w-[80cqw] text-[5cqw] font-medium leading-snug">
        {info.line}
      </Rise>
      {!isCard && <Confetti pal={pal} />}
    </Slide>
  );
}

function Summary({ s, t, f, pal, isCard, actions }: SlideCtx) {
  const yearLabel = s.year === 'all' ? 'all' : String(s.year);
  const persona = s.persona ? t.persona.types[s.persona.code] : null;
  const box = 'rounded-[4cqw] p-[3.4cqw]';
  // One size for the three handles, small enough for the longest to fit its half of the row.
  const top3 = s.people.slice(0, 3);
  const longest = top3.reduce((a, p) => (p.handle.length > a.length ? p.handle : a), '');
  const peopleSize = fit(`1. @${longest}`, 3.8, 34, 0.58, 2.4);
  return (
    <Slide className="!pt-[10cqh]">
      <div className="flex items-center gap-[3.4cqw]">
        <Avatar size="15cqw" ring={pal.accent} />
        <div className="min-w-0">
          <div className="display text-[8.4cqw] leading-none">{t.summary.title(yearLabel)}</div>
          <div className="mt-[0.6cqh] truncate text-[3.4cqw] font-semibold opacity-80" dir="ltr">
            @{s.meta.handle}
          </div>
        </div>
      </div>

      <div className="mt-[2.6cqh] grid grid-cols-2 gap-[2.6cqw]">
        <div className={box} style={{ background: pal.accent, color: pal.bg }}>
          <div className="text-[3cqw] font-bold opacity-80">{t.summary.posts}</div>
          <div className="display num text-[11cqw]">{f.n(s.totals.all)}</div>
        </div>
        <div className={box} style={{ background: pal.soft }}>
          <div className="text-[3cqw] font-bold opacity-80">{t.summary.peak}</div>
          <div className="display num text-[11cqw]">{s.peakHour != null ? f.hour(s.peakHour) : '—'}</div>
        </div>
        <div className={box} style={{ background: pal.soft }}>
          <div className="mb-[0.8cqh] text-[3cqw] font-bold opacity-80">{t.summary.people}</div>
          {top3.map((p, i) => (
            <div key={p.handle} className="truncate font-black leading-snug" style={{ fontSize: peopleSize }} dir="ltr">
              {i + 1}. @{p.handle}
            </div>
          ))}
        </div>
        <div className={box} style={{ background: pal.soft }}>
          <div className="mb-[0.8cqh] text-[3cqw] font-bold opacity-80">{t.summary.words}</div>
          {s.words.top.slice(0, 3).map((w, i) => (
            <div key={w.key} className="truncate text-[3.8cqw] font-black leading-snug">
              {i + 1}. <bdi>{w.key}</bdi>
            </div>
          ))}
        </div>
        {persona && (
          <div className={`${box} col-span-2`} style={{ background: pal.accent2, color: pal.bg }}>
            <div className="text-[3cqw] font-bold opacity-80">
              {t.summary.persona} · <span dir="ltr">{s.persona!.code}</span>
            </div>
            <div className="display text-[7.6cqw] leading-none">{persona.name}</div>
          </div>
        )}
        {(s.emoji.length > 0 || (s.streak && s.streak.length > 1)) && (
          <div className={`${box} col-span-2 flex items-center justify-between`} style={{ background: pal.soft }}>
            {s.emoji.length > 0 && <div className="text-[7cqw] leading-none">{s.emoji.slice(0, 4).map((e) => showEmoji(e.key)).join(' ')}</div>}
            {s.streak && s.streak.length > 1 && (
              <div className="text-end">
                <div className="text-[3cqw] font-bold opacity-80">{t.summary.streak}</div>
                <div className="display num text-[6cqw]">{t.common.days(s.streak.length, f.n(s.streak.length))}</div>
              </div>
            )}
          </div>
        )}
      </div>

      {isCard || !actions ? (
        <div className="mt-auto flex items-center justify-between text-[3cqw] font-bold opacity-75">
          <span>{t.summary.footer}</span>
          <span>{t.notAffiliated}</span>
        </div>
      ) : (
        <SummaryActions s={s} t={t} f={f} pal={pal} actions={actions} />
      )}
    </Slide>
  );
}

function SummaryActions({ s, t, pal, actions }: Pick<SlideCtx, 's' | 't' | 'f' | 'pal'> & { actions: NonNullable<SlideCtx['actions']> }) {
  const btn = 'inline-flex items-center gap-[1.6cqw] rounded-full border-0 px-[4cqw] py-[2.4cqw] text-[3.6cqw] font-black transition-transform active:scale-95 disabled:opacity-50';
  return (
    <div className="mt-auto pt-[2cqh]" data-interactive>
      <div className="flex flex-wrap gap-[2cqw]">
        <button className={btn} style={{ background: pal.ink, color: pal.bg }} onClick={actions.share} disabled={!!actions.busy}>
          <Icon as={Share2} /> {t.common.share}
        </button>
        <button className={btn} style={{ background: pal.accent, color: pal.bg }} onClick={actions.saveAll} disabled={!!actions.busy}>
          <Icon as={Images} /> {actions.busy ?? t.common.saveAll}
        </button>
        <button className={btn} style={{ background: pal.soft, color: pal.ink }} onClick={actions.explore}>
          <Icon as={BarChart3} /> {t.common.explore}
        </button>
        <button className={btn} style={{ background: pal.soft, color: pal.ink }} onClick={actions.replay}>
          <Icon as={RotateCcw} /> {t.common.replay}
        </button>
      </div>
      {s.availableYears.length > 1 && (
        <div className="mt-[2cqh]">
          <div className="mb-[1cqh] text-[3cqw] font-bold opacity-75">{t.summary.otherYear}</div>
          <div className="scrollbar-none flex gap-[1.6cqw] overflow-x-auto pb-[0.5cqh]" dir="ltr">
            {[...s.availableYears].reverse().map((y) => (
              <button
                key={y}
                className="num shrink-0 rounded-full border-0 px-[3cqw] py-[1.4cqw] text-[3.4cqw] font-bold"
                style={{ background: y === s.year ? pal.accent2 : pal.soft, color: y === s.year ? pal.bg : pal.ink }}
                onClick={() => actions.pickYear(y)}
              >
                {y}
              </button>
            ))}
            <button
              className="shrink-0 rounded-full border-0 px-[3cqw] py-[1.4cqw] text-[3.4cqw] font-bold"
              style={{ background: s.year === 'all' ? pal.accent2 : pal.soft, color: s.year === 'all' ? pal.bg : pal.ink }}
              onClick={() => actions.pickYear('all')}
            >
              {t.common.allTime}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export const EXTRA_SLIDES: SlideDef[] = [
  { id: 'grok', palette: 'ink', duration: 7000, enabled: (s) => !!s.grok && s.grok.count >= 3, render: (c) => <Grok {...c} /> },
  {
    id: 'searches',
    palette: 'mint',
    duration: 7000,
    enabled: (s) => !!s.searches && (s.year === 'all' ? s.searches.all.length > 0 : s.searches.inYear.length > 0),
    render: (c) => <Searches {...c} />,
  },
  { id: 'notes', palette: 'butter', duration: 7000, card: true, enabled: (s) => !!s.notes && s.notes.written + s.notes.rated >= 2, render: (c) => <Notes {...c} /> },
  { id: 'defense', palette: 'hot', duration: 7000, enabled: (s) => !!s.defense && s.defense.blocks + s.defense.mutes >= 3, render: (c) => <Defense {...c} /> },
  {
    id: 'then-now',
    palette: 'lemon',
    duration: 9000,
    card: true,
    enabled: (s) => !!s.prev && s.prev.all >= 10 && s.totals.all >= 10,
    render: (c) => <ThenNow {...c} />,
  },
  { id: 'bookends', palette: 'navy', duration: 9000, enabled: (s) => !!s.firstPost, render: (c) => <Bookends {...c} /> },
  { id: 'persona', palette: 'grape', duration: 10000, card: true, enabled: (s) => !!s.persona, render: (c) => <Persona {...c} /> },
  { id: 'summary', palette: 'tangerine', duration: Infinity, card: true, enabled: () => true, render: (c) => <Summary {...c} /> },
];

export { signedPct };
