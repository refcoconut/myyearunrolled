import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { COPY, I18nContext, detectLang, makeFmt, pathForLang, saveLang, type I18n, type Lang } from './i18n';
import { browserTimeZone } from './stats/time';
import type { DatasetMeta, YearKey, YearStats } from './stats/types';
import { OCT7_RANGE } from './stats/skip';
import { SkipGate } from './landing/SkipGate';
import { ArchiveClient, type LoadProgress, type ReadyInfo } from './worker/client';
import { fromDevServer, type ArchiveSource } from './archive/sources';
import { Landing } from './landing/Landing';
import { Loading } from './landing/Loading';
import type { SlideDef, SummaryActions } from './story/types';
import { MediaContext, WhoContext, type Who } from './ui/Post';
import type { CardEnv } from './share/renderCard';
import { captureError, log, setContext, track } from './telemetry';
import { ShareSheet } from './share/ShareSheet';
import { PALETTES } from './ui/theme';
import { seasonYear } from './site';
import { isStaleBuildError, reloadForUpdate, takeUpdateNotice } from './update';

type Phase = 'landing' | 'loading' | 'gate' | 'story' | 'explore';
// How the archive was opened, as a telemetry label. Never the folder or file name.
const SOURCE_LABEL: Record<ArchiveSource['kind'], string> = { directory: 'folder', files: 'folder_upload', zip: 'zip', entries: 'drop', http: 'dev' };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const params = new URLSearchParams(location.search);

// The story, dashboard and share cards load on first use (see viewer.ts). A failed load is
// forgotten, so the next archive tries again.
type Viewer = typeof import('./viewer');
let viewerLoad: Promise<Viewer> | null = null;
const loadViewer = () =>
  (viewerLoad ??= import('./viewer').catch((e) => {
    viewerLoad = null;
    throw e;
  }));

// Set when the page just reloaded itself to pick up a new version of the site (see update.ts).
const reloadedForUpdate = typeof window !== 'undefined' && takeUpdateNotice();

type SkipPref = 'skip' | 'show' | null;
const SKIP_KEY = 'unrolled.oct7';
function loadSkipPref(): SkipPref {
  try {
    const v = localStorage.getItem(SKIP_KEY);
    return v === 'skip' || v === 'show' ? v : null;
  } catch {
    return null;
  }
}
function saveSkipPref(v: Exclude<SkipPref, null>) {
  try {
    localStorage.setItem(SKIP_KEY, v);
  } catch {
  }
}
function offerSkip(meta: DatasetMeta | undefined, tz: string): boolean {
  if (!meta) return false;
  const langs = typeof navigator !== 'undefined' ? navigator.languages ?? [navigator.language] : [];
  return (meta.heShare ?? 0) >= 0.5 || tz === 'Asia/Jerusalem' || langs.some((l) => /^(he|iw)\b/i.test(l));
}

export function App() {
  const [lang, setLang] = useState<Lang>(detectLang);
  const [tz, setTz] = useState(browserTimeZone);
  const [phase, setPhase] = useState<Phase>('landing');
  const [progress, setProgress] = useState<LoadProgress | null>(null);
  const [error, setError] = useState<string | null>(() => (reloadedForUpdate ? COPY[detectLang()].landing.errors.updated : null));
  const [info, setInfo] = useState<ReadyInfo | null>(null);
  const [stats, setStats] = useState<YearStats | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [startAt, setStartAt] = useState(0);
  const [skipPref, setSkipPref] = useState<SkipPref>(loadSkipPref);
  const [afterGate, setAfterGate] = useState<Phase>('story');
  const [viewer, setViewer] = useState<Viewer | null>(null);
  const [sharing, setSharing] = useState<SlideDef | null>(null);
  const client = useRef<ArchiveClient | null>(null);
  const demoNow = useRef(0);
  const pendingLang = useRef<Lang | null>(null);
  const keepPlaceFor = useRef<YearStats | null>(null);
  const shownSlide = useRef<{ id: string; index: number; total: number } | null>(null);
  // How far into the current story the viewer got, reported once per milestone.
  const storyRun = useRef<{ stats: YearStats | null; reached: Set<number> }>({ stats: null, reached: new Set() });
  const skipRef = useRef<SkipPref>(skipPref);
  const skipRange = skipPref === 'skip' ? OCT7_RANGE : null;

  const enter = useCallback((st: YearStats, meta: DatasetMeta, zone: string, target: Phase) => {
    if (skipRef.current == null && st.sensitive.posts > 0 && offerSkip(meta, zone)) {
      setAfterGate(target);
      setPhase('gate');
    } else setPhase(target);
  }, []);

  const t = COPY[lang];
  const i18n: I18n = useMemo(() => ({ lang, t: COPY[lang], f: makeFmt(lang, tz) }), [lang, tz]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = COPY[lang].dir;
    document.title = COPY[lang].seo.title(seasonYear());
    setContext({ ui_lang: lang });
    // Keep the address on this language's page, so a reload or a shared link opens it in the same language.
    const want = pathForLang(lang, location.pathname);
    if (want !== location.pathname) history.replaceState(history.state, '', want + location.search + location.hash);
  }, [lang]);

  const yearKind = useCallback((y: YearKey) => (y === 'all' ? 'all' : y === info?.defaultYear ? 'latest' : 'earlier'), [info]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(id);
  }, [toast]);

  const toggleLang = useCallback(async () => {
    const n: Lang = (pendingLang.current ?? lang) === 'he' ? 'en' : 'he';
    pendingLang.current = n;
    saveLang(n);
    track('language_changed', { to: n, phase });
    const c = client.current;
    // The sample archive is generated in the UI language. Regenerate it so the posts,
    // words and name switch language too, and keep the viewer on the same slide.
    if (c && info?.meta.isDemo && stats) {
      try {
        const inf = await c.demo(tz, n, demoNow.current);
        const st = await c.compute(stats.year, tz, skipRef.current === 'skip' ? OCT7_RANGE : null);
        if (pendingLang.current !== n) return;
        keepPlaceFor.current = st;
        if (storyRun.current.stats === stats) storyRun.current.stats = st;
        setInfo(inf);
        setStats(st);
      } catch (e) {
        captureError(e, 'sample_language');
      }
    }
    if (pendingLang.current !== n) return;
    pendingLang.current = null;
    setLang(n);
  }, [lang, info, stats, tz, phase]);

  const begin = useCallback(
    async (load: (c: ArchiveClient) => Promise<ReadyInfo>, source: string) => {
      log.info('archive load started', { source });
      setError(null);
      setProgress(null);
      setPhase('loading');
      client.current?.dispose();
      const c = new ArchiveClient();
      client.current = c;
      const started = performance.now();
      const viewerReady = loadViewer();
      viewerReady.catch(() => {}); // reported below, once the archive has loaded
      try {
        const inf = await load(c);
        const requested = params.get('year');
        const year: YearKey = requested === 'all' ? 'all' : requested && inf.years.includes(Number(requested)) ? Number(requested) : inf.defaultYear;
        const st = await c.compute(year, tz, skipRef.current === 'skip' ? OCT7_RANGE : null);
        const wait = 1500 - (performance.now() - started);
        if (wait > 0) await sleep(wait);
        const v = await viewerReady;
        setViewer(v);
        setInfo(inf);
        setStats(st);
        const jump = params.get('slide');
        setStartAt(jump ? Math.max(0, v.slidesFor(st).findIndex((d) => d.id === jump)) : 0);
        enter(st, inf.meta, tz, 'story');
        track('archive_opened', { source, seconds: Math.round((performance.now() - started) / 100) / 10 });
        log.info('archive load finished', { source });
      } catch (e) {
        // A tab opened before the last deploy asks for files that are gone: reload to get the new build.
        if (isStaleBuildError(e) && reloadForUpdate()) return;
        const msg = (e as Error).message;
        if (msg === 'NO_TWEETS') track('archive_failed', { source, reason: 'no_posts' });
        else if (msg === 'EMPTY') track('archive_failed', { source, reason: 'empty' });
        else {
          track('archive_failed', { source, reason: 'error' });
          captureError(e, 'load');
        }
        const known = msg === 'NO_TWEETS' || msg === 'EMPTY' ? COPY[lang].landing.errors[msg] : null;
        setError(known ?? `${COPY[lang].landing.errors.generic} (${msg})`);
        setPhase('landing');
      }
    },
    [tz, lang, enter],
  );

  const onSource = useCallback(
    async (get: () => Promise<ArchiveSource>, via: string) => {
      let src: ArchiveSource;
      try {
        src = await get();
      } catch (e) {
        // Opening a zip loads the zip reader first, which a tab from before the last deploy cannot find.
        if (isStaleBuildError(e) && reloadForUpdate()) return;
        if ((e as Error).name !== 'AbortError') {
          track('archive_failed', { source: via, reason: 'unreadable' });
          captureError(e, 'pick');
          setError(`${COPY[lang].landing.errors.generic} (${(e as Error).message})`);
        }
        return;
      }
      begin((c) => c.load(src, tz, setProgress), SOURCE_LABEL[src.kind] ?? 'other');
    },
    [begin, tz, lang],
  );

  const onDemo = useCallback(() => {
    demoNow.current = Date.now();
    begin((c) => c.demo(tz, lang, demoNow.current), 'sample');
  }, [begin, tz, lang]);

  const onDev = useCallback(async () => {
    const src = await fromDevServer();
    if (!src) {
      setError('Dev archive not available. Set ARCHIVE_DIR in .env.local and restart the dev server.');
      return;
    }
    begin((c) => c.load(src, tz, setProgress), 'dev');
  }, [begin, tz]);

  useEffect(() => {
    if (params.has('demo')) onDemo();
    else if (import.meta.env.DEV && params.has('dev')) onDev();
  }, []);

  const recompute = useCallback(
    async (year: YearKey, zone: string, toPhase?: Phase) => {
      if (!client.current) return;
      const st = await client.current.compute(year, zone, skipRef.current === 'skip' ? OCT7_RANGE : null);
      setStats(st);
      if (toPhase) setStartAt(0);
      if (info) enter(st, info.meta, zone, toPhase ?? (phase === 'gate' ? afterGate : phase));
      else if (toPhase) setPhase(toPhase);
    },
    [info, enter, phase, afterGate],
  );

  const chooseSkip = useCallback(
    async (skip: boolean, then?: Phase) => {
      const v = skip ? 'skip' : 'show';
      saveSkipPref(v);
      skipRef.current = v;
      setSkipPref(v);
      if (!client.current || !stats || !viewer) return;
      const st = await client.current.compute(stats.year, tz, skip ? OCT7_RANGE : null);
      setStats(st);
      const jump = params.get('slide');
      if (then === 'story' || (!then && afterGate === 'story')) setStartAt(jump ? Math.max(0, viewer.slidesFor(st).findIndex((d) => d.id === jump)) : 0);
      setPhase(then ?? afterGate);
    },
    [stats, tz, afterGate, viewer],
  );

  const changeTz = useCallback(
    (zone: string) => {
      track('timezone_changed');
      setTz(zone);
      if (stats) recompute(stats.year, zone);
    },
    [stats, recompute],
  );

  const media = useCallback((p?: string) => client.current?.mediaUrl(p) ?? Promise.resolve(null), []);
  const who: Who = useMemo(
    () => ({ handle: info?.meta.handle ?? 'you', displayName: info?.meta.displayName ?? '', avatarPath: info?.meta.avatarPath }),
    [info],
  );
  const slides = useMemo(() => (stats && viewer ? viewer.slidesFor(stats) : []), [stats, viewer]);
  const seed = stats ? `${stats.meta.handle}:${stats.year}` : '';
  const env = useCallback((): CardEnv => ({ i18n, media, who, stats: stats!, seed }), [i18n, media, who, stats, seed]);
  if (import.meta.env.DEV)
    (window as unknown as { __unrolled: unknown }).__unrolled = {
      stats,
      info,
      slides: slides.map((s) => s.id),
      card: async (id: string, post?: string) => {
        const def = slides.find((s) => s.id === id);
        return def && stats && viewer ? URL.createObjectURL(await viewer.renderCard(def, env(), { post })) : null;
      },
    };

  // Opens the share sheet for a card; the story pauses while it is open.
  const shareSlide = useCallback((def: SlideDef) => setSharing(def), []);

  const actions: SummaryActions = useMemo(
    () => ({
      busy,
      share: () => {
        const d = slides.find((s) => s.id === 'summary');
        if (d) shareSlide(d);
      },
      saveAll: async () => {
        if (!stats || !viewer || busy) return;
        const cards = slides.filter((s) => s.card).map((def, i) => ({ def, name: viewer.cardName(def, stats, i) }));
        try {
          const where = await viewer.saveAllCards(cards, env(), client.current?.source?.dirHandle, (d, n) => setBusy(`${t.common.savingCards} ${d}/${n}`));
          setToast(t.common.saved(where));
          track('cards_saved', { count: cards.length, to: where.endsWith('.zip') ? 'zip' : 'folder' }, { beacon: true });
        } catch (e) {
          captureError(e, 'save_cards');
          setToast(`${t.landing.errors.generic} (${(e as Error).message})`);
        } finally {
          setBusy(null);
        }
      },
      explore: () => {
        track('dashboard_opened', { from: 'summary' });
        setPhase('explore');
      },
      replay: () => {
        track('story_replayed');
        setStartAt(0);
        setStats((s) => (s ? { ...s } : s));
      },
      pickYear: (y) => {
        track('year_changed', { to: yearKind(y), from: 'summary' });
        recompute(y, tz, 'story');
      },
    }),
    [busy, slides, stats, viewer, env, t, tz, recompute, shareSlide, yearKind],
  );

  const newArchive = () => {
    client.current?.dispose();
    client.current = null;
    setInfo(null);
    setStats(null);
    setPhase('landing');
  };

  return (
    <I18nContext.Provider value={i18n}>
      <MediaContext.Provider value={media}>
        <WhoContext.Provider value={who}>
          {phase === 'landing' && <Landing onSource={onSource} onDemo={onDemo} onDev={import.meta.env.DEV ? onDev : undefined} onToggleLang={toggleLang} error={error} />}
          {phase === 'loading' && <Loading progress={progress} />}
          {phase === 'gate' && <SkipGate onChoose={(skip) => chooseSkip(skip)} />}
          {phase === 'story' && stats && viewer && (
            <viewer.StoryPlayer
              stats={stats}
              slides={slides}
              seed={seed}
              actions={actions}
              startAt={startAt}
              keepPlace={keepPlaceFor.current === stats}
              onExit={() => {
                const s = shownSlide.current;
                if (s) track('story_exited', { slide: s.id, index: s.index, total: s.total });
                track('dashboard_opened', { from: 'story' });
                setPhase('explore');
              }}
              onSlide={(id, index, total) => {
                shownSlide.current = { id, index, total };
                const run = storyRun.current;
                if (run.stats !== stats) {
                  run.stats = stats;
                  run.reached = new Set();
                }
                const pct = ((index + 1) / total) * 100;
                for (const m of [25, 50, 75, 100]) {
                  if (pct < m || run.reached.has(m)) continue;
                  run.reached.add(m);
                  if (m === 100) track('story_completed', { year: yearKind(stats.year), total });
                  else track('story_progress', { percent: m, year: yearKind(stats.year) });
                }
              }}
              onToggleLang={toggleLang}
              onShareSlide={shareSlide}
              hold={!!sharing}
            />
          )}
          {phase === 'explore' && stats && viewer && client.current && (
            <viewer.Dashboard
              key={info?.meta.isDemo ? lang : 'archive'}
              stats={stats}
              tz={tz}
              onYear={(y) => {
                track('year_changed', { to: yearKind(y), from: 'dashboard' });
                recompute(y, tz);
              }}
              onTz={changeTz}
              onBack={() => {
                setStartAt(0);
                setPhase('story');
              }}
              onToggleLang={toggleLang}
              onNewArchive={newArchive}
              queryDay={(key) => client.current!.day(tz, key, skipRange)}
              queryWord={(w) => client.current!.word(tz, stats.year, w, skipRange)}
              skip={offerSkip(info?.meta, tz) ? { on: skipPref === 'skip', set: (on) => chooseSkip(on, 'explore') } : null}
            />
          )}
          {phase === 'story' && stats && viewer && (
            <ShareSheet
              open={!!sharing}
              onClose={() => setSharing(null)}
              from="story"
              pal={sharing ? PALETTES[sharing.palette] : undefined}
              card={
                sharing
                  ? {
                      id: sharing.id,
                      variants: !!sharing.quiz,
                      posts: sharing.posts?.(stats),
                      render: (choice) => viewer.renderCard(sharing, env(), choice),
                      filename: (choice) => viewer.cardName(sharing, stats, undefined, choice),
                      year: stats.year,
                    }
                  : undefined
              }
            />
          )}
          <AnimatePresence>
            {(toast || (busy && busy !== '…')) && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 20 }}
                className="fixed bottom-5 left-1/2 z-50 max-w-[90vw] -translate-x-1/2 rounded-full bg-white px-5 py-3 text-sm font-bold text-[#0e0a1f] shadow-xl"
              >
                {busy && busy !== '…' ? busy : toast}
              </motion.div>
            )}
          </AnimatePresence>
        </WhoContext.Provider>
      </MediaContext.Provider>
    </I18nContext.Provider>
  );
}
