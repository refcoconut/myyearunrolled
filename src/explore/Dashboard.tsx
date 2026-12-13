import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { showEmoji, useI18n } from '../i18n';
import { incompleteNote } from '../i18n/incomplete';
import type { PostLite, YearKey, YearStats } from '../stats/types';
import { PALETTES, type Palette } from '../ui/theme';
import { MonthBars, RadialClock, YearBars, YearCalendar } from '../ui/charts';
import { postUrl } from '../ui/Post';
import { OCT7_RANGE, inSkip } from '../stats/skip';
import { Icon } from '../ui/Icon';
import { SiteFooter } from '../ui/SiteFooter';
import { Bookmark, ExternalLink, Heart, Play, Repeat2, TrendingUp, TriangleAlert, X } from 'lucide-react';

interface Props {
  stats: YearStats;
  tz: string;
  onYear: (y: YearKey) => void;
  onTz: (tz: string) => void;
  onBack: () => void;
  onToggleLang: () => void;
  onNewArchive: () => void;
  queryDay: (key: string) => Promise<PostLite[]>;
  queryWord: (w: string) => Promise<PostLite[]>;
  skip?: { on: boolean; set: (on: boolean) => void } | null;
}

function Card({ pal, title, hint, children, className }: { pal: Palette; title: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-[28px] p-5 md:p-7 ${className ?? ''}`} style={{ background: pal.bg, color: pal.ink }}>
      <h2 className="display text-3xl md:text-4xl">{title}</h2>
      {hint && <p className="mt-1 text-sm opacity-70">{hint}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <div className="rounded-2xl bg-black/10 p-4">
      <div className="text-xs font-bold uppercase tracking-wide opacity-70">{label}</div>
      <div className="display num mt-1 text-3xl" style={{ color: accent }}>
        {value}
      </div>
    </div>
  );
}

function PostRow({ p, handle }: { p: PostLite; handle: string }) {
  const { f, t } = useI18n();
  return (
    <a href={postUrl(handle, p.id)} target="_blank" rel="noreferrer noopener" className="block rounded-2xl bg-black/15 p-4 text-inherit no-underline transition-colors hover:bg-black/25">
      <div className="flex items-center justify-between text-xs font-bold opacity-65">
        <span>
          {f.date(p.ts, true)} · {t.common.kinds[p.kind]}
          {p.replyTo ? <span dir="ltr"> · @{p.replyTo}</span> : null}
        </span>
        <span className="flex items-center gap-1">
          {t.common.openOnX} <Icon as={ExternalLink} />
        </span>
      </div>
      <p dir="auto" className="post-text mt-1.5 text-[15px] leading-relaxed">
        {p.text || '…'}
      </p>
      <div className="num mt-2 flex items-center gap-3 text-xs font-bold opacity-70">
        <span className="flex items-center gap-1">
          <Icon as={Heart} /> {f.n(p.likes)}
        </span>
        <span className="flex items-center gap-1">
          <Icon as={Repeat2} /> {f.n(p.reposts)}
        </span>
      </div>
    </a>
  );
}

function PostList({ title, posts, handle, onClose, empty }: { title: string; posts: PostLite[] | null; handle: string; onClose: () => void; empty?: string }) {
  const { t } = useI18n();
  return (
    <div className="mt-5 rounded-2xl bg-black/10 p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-lg font-black">{title}</h3>
        <button onClick={onClose} aria-label={t.common.close} className="grid h-8 w-8 place-items-center rounded-full border-0 bg-black/20 text-base text-inherit">
          <Icon as={X} />
        </button>
      </div>
      {!posts ? (
        <p className="opacity-70">{t.explore.loading}</p>
      ) : posts.length ? (
        <div className="max-h-[520px] space-y-2.5 overflow-y-auto pe-1">
          {posts.map((p) => (
            <PostRow key={p.id} p={p} handle={handle} />
          ))}
        </div>
      ) : (
        <p className="opacity-70">{empty ?? t.explore.none}</p>
      )}
    </div>
  );
}

const zones = (() => {
  try {
    return (Intl as any).supportedValuesOf('timeZone') as string[];
  } catch {
    return ['UTC', 'Asia/Jerusalem', 'Europe/London', 'Europe/Berlin', 'America/New_York', 'America/Chicago', 'America/Los_Angeles', 'Asia/Tokyo', 'Australia/Sydney'];
  }
})();

export function Dashboard({ stats: s, tz, onYear, onTz, onBack, onToggleLang, onNewArchive, queryDay, queryWord, skip }: Props) {
  const { t, f, lang } = useI18n();
  const P = PALETTES;
  const missing = incompleteNote(s.meta, t, lang);
  const [day, setDay] = useState<{ key: string; posts: PostLite[] | null } | null>(null);
  const [word, setWord] = useState<{ w: string; posts: PostLite[] | null } | null>(null);

  // Each list keeps only the answer to its latest question: an answer that arrives after another
  // day or word was opened, or after the year, time zone or sensitive-days filter changed, is
  // dropped. Otherwise a day opened before the filter was turned on would stay on screen.
  const dayAsked = useRef(0);
  const wordAsked = useRef(0);
  useEffect(() => {
    dayAsked.current++;
    wordAsked.current++;
    setDay(null);
    setWord(null);
  }, [s.year, tz, skip?.on]);

  const openDay = async (key: string) => {
    const n = ++dayAsked.current;
    setDay({ key, posts: null });
    const posts = await queryDay(key);
    if (n === dayAsked.current) setDay({ key, posts });
  };
  const openWord = async (w: string) => {
    const n = ++wordAsked.current;
    setWord({ w, posts: null });
    const posts = await queryWord(w);
    if (n === wordAsked.current) setWord({ w, posts });
  };

  const persona = s.persona ? t.persona.types[s.persona.code] : null;
  const ct = s.chronotype ? t.clock.types[s.chronotype] : null;
  const zoneList = useMemo(() => (zones.includes(tz) ? zones : [tz, ...zones]), [tz]);

  return (
    <div className="min-h-[100dvh] pb-16" style={{ background: '#0e0a1f' }}>
      <header className="sticky top-0 z-20 border-b border-white/10 bg-[#0e0a1f]/85 backdrop-blur-lg">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 py-3">
          <button onClick={onBack} className="inline-flex items-center gap-2 rounded-full border-0 bg-white px-4 py-2 text-sm font-black text-[#0e0a1f]">
            <Icon as={Play} /> {t.explore.backToStory}
          </button>
          <span className="kicker me-auto ms-2 hidden text-sm opacity-80 sm:inline">
            {t.appName} · {t.explore.title}
          </span>
          <select value={String(s.year)} onChange={(e) => onYear(e.target.value === 'all' ? 'all' : Number(e.target.value))} className="rounded-full border-0 bg-white/10 px-3 py-2 text-sm font-bold text-white" aria-label={t.common.year}>
            {[...s.availableYears].reverse().map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
            <option value="all">{t.common.allTime}</option>
          </select>
          <select value={tz} onChange={(e) => onTz(e.target.value)} className="max-w-[44vw] rounded-full border-0 bg-white/10 px-3 py-2 text-sm font-bold text-white" aria-label={t.explore.timezone} title={t.explore.timezone}>
            {zoneList.map((z) => (
              <option key={z} value={z}>
                {z}
              </option>
            ))}
          </select>
          {skip && (
            <button
              role="switch"
              aria-checked={skip.on}
              onClick={() => skip.set(!skip.on)}
              className="inline-flex items-center gap-2 rounded-full border-0 bg-white/10 px-3 py-2 text-sm font-bold text-white"
            >
              <span className="relative h-4 w-7 rounded-full transition-colors" style={{ background: skip.on ? '#3CF0C5' : 'rgba(255,255,255,0.3)' }}>
                <span className="absolute top-0.5 h-3 w-3 rounded-full bg-white transition-all" style={{ insetInlineStart: skip.on ? '0.875rem' : '0.125rem' }} />
              </span>
              {t.sensitive.toggle}
            </button>
          )}
          <button onClick={onToggleLang} className="rounded-full border-0 bg-white/10 px-3 py-2 text-sm font-bold text-white" aria-label={t.common.languageName} title={t.common.languageName} lang={t.common.languageTag}>
            {t.common.language}
          </button>
          <button onClick={onNewArchive} className="rounded-full border-0 bg-white/10 px-3 py-2 text-sm font-bold text-white">
            {t.common.newArchive}
          </button>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-5 px-4 pt-6 lg:grid-cols-2">
        {missing && (
          <p role="note" className="flex items-start gap-3 rounded-2xl border border-[#FFC94D]/30 bg-[#FFC94D]/10 px-4 py-3 text-sm font-medium leading-relaxed lg:col-span-2">
            <span className="mt-0.5 shrink-0 text-[#FFC94D]">
              <Icon as={TriangleAlert} />
            </span>
            {missing}
          </p>
        )}
        <Card pal={P.grape} title={`${t.explore.overview} · ${f.year(s.year)}`} className="lg:col-span-2">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label={t.summary.posts} value={f.n(s.totals.all)} accent={P.grape.accent} />
            <Stat label={t.common.kinds.reply} value={f.n(s.totals.reply)} />
            <Stat label={t.common.kinds.original} value={f.n(s.totals.original)} />
            <Stat label={t.common.kinds.repost} value={f.n(s.totals.repost)} />
            <Stat label={t.reach.likes} value={f.n(s.reach.likes)} accent={P.grape.accent2} />
            {s.likesGiven && <Stat label={`≈ ${t.likes.unit}`} value={f.n(s.likesGiven.count)} />}
            <Stat label={t.volume.unit} value={f.n(s.words.total)} />
            <Stat label={t.summary.streak} value={s.streak ? t.common.days(s.streak.length, f.n(s.streak.length)) : '—'} />
          </div>
          {persona && (
            <div className="mt-4 rounded-2xl p-4" style={{ background: P.grape.accent, color: P.grape.bg }}>
              <div className="text-xs font-bold uppercase opacity-75">
                {t.summary.persona} · <span dir="ltr">{s.persona!.code}</span>
              </div>
              <div className="display text-3xl">{persona.name}</div>
              <div className="mt-1 font-medium">{persona.line}</div>
            </div>
          )}
        </Card>

        <Card pal={P.forest} title={s.calendar ? t.calendar.title : t.calendar.allTitle} hint={s.calendar ? t.explore.calendarHint : undefined} className="lg:col-span-2">
          <div style={{ containerType: 'inline-size' }} className="mx-auto max-w-3xl">
            {s.calendar ? (
              <YearCalendar year={s.calendar.year} counts={s.calendar.counts} max={s.calendar.max} pal={P.forest} onDay={openDay} highlight={day?.key} compact />
            ) : (
              <YearBars perYear={s.perYear} pal={P.forest} />
            )}
          </div>
          {day && (
            <PostList
              title={t.explore.dayTitle(f.day(day.key, true))}
              posts={day.posts}
              handle={s.meta.handle}
              onClose={() => setDay(null)}
              empty={skip?.on && inSkip(day.key, OCT7_RANGE) ? t.sensitive.daySkipped : undefined}
            />
          )}
        </Card>

        <Card pal={P.ink} title={t.clock.title} hint={ct ? `${ct.name} · ${ct.line}` : undefined}>
          <div className="mx-auto aspect-square max-w-[340px]">
            <RadialClock hours={s.hours} pal={P.ink} peak={s.peakHour} />
          </div>
          <div className="mt-4 text-sm font-bold opacity-80">{t.explore.months}</div>
          <div style={{ containerType: 'inline-size' }} className="mt-2">
            <MonthBars months={s.months} pal={P.ink} highlight={s.peakMonth} height="160px" />
          </div>
        </Card>

        <Card pal={P.plum} title={t.people.title} hint={t.people.sub}>
          <ol className="space-y-2">
            {s.people.map((p, i) => (
              <li key={p.handle} className="flex items-center gap-3 rounded-2xl bg-black/15 px-4 py-2.5">
                <span className="display num w-8 text-2xl" style={{ color: i < 3 ? P.plum.accent : undefined }}>
                  {i + 1}
                </span>
                <a href={`https://x.com/${p.handle}`} target="_blank" rel="noreferrer noopener" className="truncate font-black text-inherit no-underline" dir="ltr">
                  @{p.handle}
                </a>
                <span className="num ms-auto shrink-0 text-xs font-semibold opacity-70">{t.people.row(p.replies, p.mentions, p.reposts, p.quotes)}</span>
              </li>
            ))}
          </ol>
        </Card>

        <Card pal={P.mint} title={t.words.topTitle} hint={t.explore.wordsHint} className="lg:col-span-2">
          <div className="flex flex-wrap gap-2">
            {s.words.top.map((w, i) => (
              <button
                key={w.key}
                onClick={() => openWord(w.key)}
                className="rounded-full border-0 px-4 py-2 text-base font-black"
                style={{ background: i === 0 ? P.mint.accent : P.mint.soft, color: i === 0 ? P.mint.bg : P.mint.ink }}
              >
                <bdi>{w.key}</bdi> <span className="num opacity-60">{f.n(w.n)}</span>
              </button>
            ))}
          </div>
          {s.words.rising.length > 0 && (
            <>
              <div className="mt-5 text-sm font-bold opacity-80">{t.twelve.rising}</div>
              <div className="mt-2 flex flex-wrap gap-2">
                {s.words.rising.map((w) => (
                  <button key={w.key} onClick={() => openWord(w.key)} className="rounded-full border-0 px-4 py-2 font-bold" style={{ background: P.mint.accent2, color: P.mint.bg }}>
                    <bdi>{w.key}</bdi> <Icon as={TrendingUp} />
                  </button>
                ))}
              </div>
            </>
          )}
          {s.words.monthly.some(Boolean) && (
            <>
              <div className="mt-5 text-sm font-bold opacity-80">{t.twelve.title}</div>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-6">
                {s.words.monthly.map((w, m) =>
                  w ? (
                    <button key={m} onClick={() => openWord(w)} className="rounded-xl border-0 px-3 py-2 text-start" style={{ background: P.mint.soft, color: P.mint.ink }}>
                      <div className="text-[11px] font-bold uppercase opacity-60">{f.month(m, 'short')}</div>
                      <bdi className="font-black">{w}</bdi>
                    </button>
                  ) : null,
                )}
              </div>
            </>
          )}
          <div className="mt-5 flex flex-wrap items-center gap-4">
            {s.emoji.length > 0 && <div className="text-3xl">{s.emoji.map((e) => showEmoji(e.key)).join(' ')}</div>}
            {s.hashtags.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {s.hashtags.map((h) => (
                  <span key={h.key} className="rounded-full px-3 py-1 text-sm font-bold" style={{ background: P.mint.soft }}>
                    #{h.key}
                  </span>
                ))}
              </div>
            )}
          </div>
          {word && <PostList title={t.explore.wordTitle(word.w)} posts={word.posts} handle={s.meta.handle} onClose={() => setWord(null)} />}
        </Card>

        <Card pal={P.hot} title={t.reach.kicker} hint={t.reach.note}>
          <div className="space-y-2.5">
            {s.reach.top.map((p) => (
              <PostRow key={p.id} p={p} handle={s.meta.handle} />
            ))}
          </div>
        </Card>

        <Card pal={P.electric} title={t.insights.title} hint={t.insights.sub}>
          {s.insights.length ? (
            <ul className="space-y-3 text-lg font-bold">
              {s.insights.map((ins, i) => (
                <li key={i} className="rounded-2xl bg-black/15 p-4">
                  {ins.type === 'bestWindow'
                    ? t.insights.bestWindow(f.hour(ins.startHour), f.hour((ins.startHour + 3) % 24), f.mult(ins.ratio))
                    : ins.type === 'mediaBoost'
                      ? ins.ratio >= 1
                        ? t.insights.mediaUp(f.mult(ins.ratio))
                        : t.insights.mediaDown
                      : ins.type === 'lengthSweetSpot'
                        ? t.insights.length[ins.bucket](f.mult(ins.ratio))
                        : t.insights.bestWeekday(f.weekday(ins.weekday), f.mult(ins.ratio))}
                </li>
              ))}
            </ul>
          ) : (
            <p className="opacity-75">{t.explore.none}</p>
          )}
          {s.links && (
            <>
              <div className="mt-5 text-sm font-bold opacity-80">
                {t.links.kicker} · {t.links.line(f.n(s.links.posts), f.n(s.links.sites))}
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {s.links.top.map((d) => (
                  <span key={d.key} className="rounded-full bg-black/15 px-3 py-1 text-sm font-bold">
                    <bdi>{lang === 'he' ? d.he : d.en}</bdi> · {f.n(d.n)}
                  </span>
                ))}
              </div>
            </>
          )}
        </Card>

        <Card pal={P.butter} title={t.explore.perYear} className="lg:col-span-2">
          <div style={{ containerType: 'inline-size' }} className="mx-auto max-w-3xl">
            <YearBars perYear={s.perYear} pal={P.butter} highlight={typeof s.year === 'number' ? s.year : undefined} />
          </div>
          <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
            {s.grok && <Stat label={`Grok · ${t.grok.count}`} value={f.n(s.grok.count)} />}
            {s.notes && s.notes.written > 0 && <Stat label={t.notes.written} value={f.n(s.notes.written)} />}
            {s.notes && s.notes.rated > 0 && <Stat label={t.notes.rated} value={f.n(s.notes.rated)} />}
            {s.network && <Stat label={t.explore.mutuals} value={f.n(s.network.mutuals)} />}
            {s.defense && <Stat label={t.defense.blocks} value={f.n(s.defense.blocks)} />}
          </div>
        </Card>

        {s.searches && (
          <Card pal={P.mint} title={t.explore.searches} hint={t.searches.note}>
            <ul className="space-y-2">
              {s.searches.all.map((x, i) => (
                <li key={x.query + i} className="flex items-center gap-3 rounded-2xl bg-black/10 px-4 py-3">
                  <Icon as={Bookmark} />
                  <bdi className="min-w-0 flex-1 font-black leading-snug [overflow-wrap:anywhere]">{x.query}</bdi>
                  {x.ts != null && <span className="num shrink-0 text-sm font-bold opacity-70">{f.date(x.ts, true)}</span>}
                </li>
              ))}
            </ul>
          </Card>
        )}
      </main>
      <SiteFooter className="mt-12" />
    </div>
  );
}
