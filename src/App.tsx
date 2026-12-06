import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { COPY, I18nContext, detectLang, makeFmt, saveLang, type I18n, type Lang } from './i18n';
import { browserTimeZone } from './stats/time';
import type { DatasetMeta, YearKey, YearStats } from './stats/types';
import { OCT7_RANGE } from './stats/skip';
import { SkipGate } from './landing/SkipGate';
import { ArchiveClient, type LoadProgress, type ReadyInfo } from './worker/client';
import { fromDevServer, type ArchiveSource } from './archive/sources';
import { Landing } from './landing/Landing';
import { Loading } from './landing/Loading';
import { StoryPlayer } from './story/StoryPlayer';
import { slidesFor } from './story/registry';
import type { SlideDef, SummaryActions } from './story/types';
import { Dashboard } from './explore/Dashboard';
import { MediaContext, WhoContext, type Who } from './ui/Post';
import { cardName, renderCard, saveAllCards, shareOrDownload, type CardEnv } from './share/renderCard';

type Phase = 'landing' | 'loading' | 'gate' | 'story' | 'explore';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const params = new URLSearchParams(location.search);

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
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<ReadyInfo | null>(null);
  const [stats, setStats] = useState<YearStats | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [startAt, setStartAt] = useState(0);
  const [skipPref, setSkipPref] = useState<SkipPref>(loadSkipPref);
  const [afterGate, setAfterGate] = useState<Phase>('story');
  const client = useRef<ArchiveClient | null>(null);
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
  }, [lang]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(id);
  }, [toast]);

  const toggleLang = useCallback(() => {
    setLang((l) => {
      const n = l === 'he' ? 'en' : 'he';
      saveLang(n);
      return n;
    });
  }, []);

  const begin = useCallback(
    async (load: (c: ArchiveClient) => Promise<ReadyInfo>) => {
      setError(null);
      setProgress(null);
      setPhase('loading');
      client.current?.dispose();
      const c = new ArchiveClient();
      client.current = c;
      const started = performance.now();
      try {
        const inf = await load(c);
        const requested = params.get('year');
        const year: YearKey = requested === 'all' ? 'all' : requested && inf.years.includes(Number(requested)) ? Number(requested) : inf.defaultYear;
        const st = await c.compute(year, tz, skipRef.current === 'skip' ? OCT7_RANGE : null);
        const wait = 1500 - (performance.now() - started);
        if (wait > 0) await sleep(wait);
        setInfo(inf);
        setStats(st);
        const jump = params.get('slide');
        setStartAt(jump ? Math.max(0, slidesFor(st).findIndex((d) => d.id === jump)) : 0);
        enter(st, inf.meta, tz, 'story');
      } catch (e) {
        const msg = (e as Error).message;
        setError(msg === 'NO_TWEETS' ? COPY[lang].landing.errors.NO_TWEETS : `${COPY[lang].landing.errors.generic} (${msg})`);
        setPhase('landing');
      }
    },
    [tz, lang, enter],
  );

  const onSource = useCallback(
    async (get: () => Promise<ArchiveSource>) => {
      let src: ArchiveSource;
      try {
        src = await get();
      } catch (e) {
        if ((e as Error).name !== 'AbortError') setError(`${COPY[lang].landing.errors.generic} (${(e as Error).message})`);
        return;
      }
      begin((c) => c.load(src, tz, setProgress));
    },
    [begin, tz, lang],
  );

  const onDemo = useCallback(() => begin((c) => c.demo(tz, lang)), [begin, tz, lang]);

  const onDev = useCallback(async () => {
    const src = await fromDevServer();
    if (!src) {
      setError('Dev archive not available. Set ARCHIVE_DIR in .env.local and restart the dev server.');
      return;
    }
    begin((c) => c.load(src, tz, setProgress));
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
      if (!client.current || !stats) return;
      const st = await client.current.compute(stats.year, tz, skip ? OCT7_RANGE : null);
      setStats(st);
      const jump = params.get('slide');
      if (then === 'story' || (!then && afterGate === 'story')) setStartAt(jump ? Math.max(0, slidesFor(st).findIndex((d) => d.id === jump)) : 0);
      setPhase(then ?? afterGate);
    },
    [stats, tz, afterGate],
  );

  const changeTz = useCallback(
    (zone: string) => {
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
  const slides = useMemo(() => (stats ? slidesFor(stats) : []), [stats]);
  const seed = stats ? `${stats.meta.handle}:${stats.year}` : '';
  const env = useCallback((): CardEnv => ({ i18n, media, who, stats: stats!, seed }), [i18n, media, who, stats, seed]);
  if (import.meta.env.DEV)
    (window as unknown as { __unrolled: unknown }).__unrolled = {
      stats,
      info,
      slides: slides.map((s) => s.id),
      card: async (id: string) => {
        const def = slides.find((s) => s.id === id);
        return def && stats ? URL.createObjectURL(await renderCard(def, env())) : null;
      },
    };

  const shareSlide = useCallback(
    async (def: SlideDef) => {
      if (!stats || busy) return;
      setBusy('…');
      try {
        const blob = await renderCard(def, env());
        await shareOrDownload(blob, cardName(def, stats), t.tagline);
      } catch (e) {
        setToast(`${t.landing.errors.generic} (${(e as Error).message})`);
      } finally {
        setBusy(null);
      }
    },
    [stats, busy, env, t],
  );

  const actions: SummaryActions = useMemo(
    () => ({
      busy,
      share: () => {
        const d = slides.find((s) => s.id === 'summary');
        if (d) shareSlide(d);
      },
      saveAll: async () => {
        if (!stats || busy) return;
        const cards = slides.filter((s) => s.card).map((def, i) => ({ def, name: cardName(def, stats, i) }));
        try {
          const where = await saveAllCards(cards, env(), client.current?.source?.dirHandle, (d, n) => setBusy(`${t.common.savingCards} ${d}/${n}`));
          setToast(t.common.saved(where));
        } catch (e) {
          setToast(`${t.landing.errors.generic} (${(e as Error).message})`);
        } finally {
          setBusy(null);
        }
      },
      explore: () => setPhase('explore'),
      replay: () => {
        setStartAt(0);
        setStats((s) => (s ? { ...s } : s));
      },
      pickYear: (y) => recompute(y, tz, 'story'),
    }),
    [busy, slides, stats, env, t, tz, recompute, shareSlide],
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
          {phase === 'story' && stats && (
            <StoryPlayer
              stats={stats}
              slides={slides}
              seed={seed}
              actions={actions}
              startAt={startAt}
              onExit={() => setPhase('explore')}
              onToggleLang={toggleLang}
              onShareSlide={shareSlide}
            />
          )}
          {phase === 'explore' && stats && client.current && (
            <Dashboard
              stats={stats}
              tz={tz}
              onYear={(y) => recompute(y, tz)}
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
