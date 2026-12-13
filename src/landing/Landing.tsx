import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n';
import { PALETTES } from '../ui/theme';
import { ShapeField } from '../ui/Shapes';
import { Rise, Words } from '../ui/Motion';
import { Icon } from '../ui/Icon';
import { SiteFooter } from '../ui/SiteFooter';
import { ShareSheet, SiteShare } from '../share/ShareSheet';
import { ReminderSheet } from '../remind/ReminderSheet';
import { ArrowLeft, ArrowRight, BellRing, Check, ChevronDown, Clock, FileArchive, Fingerprint, FolderOpen, Heart, Images, MessageSquareQuote, Share2, Sparkles, Users, Wrench } from 'lucide-react';
import { canPickDirectory, fromDrop, fromFileList, fromZip, pickDirectory, type ArchiveSource } from '../archive/sources';
import { setTelemetryOptOut, telemetryMode } from '../telemetry';
import { GUIDE_PATH, seasonYear } from '../site';

const DISCOVER_ICONS = [Users, MessageSquareQuote, Clock, Heart, Fingerprint, Images];

interface Props {
  /** `via` is how the archive was chosen, for telemetry when it cannot be opened. */
  onSource: (get: () => Promise<ArchiveSource>, via: string) => void;
  onDemo: () => void;
  onDev?: () => void;
  onToggleLang: () => void;
  error: string | null;
}

export function Landing({ onSource, onDemo, onDev, onToggleLang, error }: Props) {
  const { t } = useI18n();
  const pal = PALETTES.grape;
  const folderInput = useRef<HTMLInputElement>(null);
  const zipInput = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [telemetry, setTelemetry] = useState(telemetryMode);
  const [sharing, setSharing] = useState(false);
  const [reminding, setReminding] = useState<string | null>(null);

  // The archive guide links here with #remind to open the reminder.
  useEffect(() => {
    if (location.hash !== '#remind') return;
    history.replaceState(history.state, '', location.pathname + location.search);
    setReminding('guide');
  }, []);

  useEffect(() => {
    let depth = 0;
    const enter = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
      depth++;
      setDragging(true);
    };
    const over = (e: DragEvent) => e.preventDefault();
    const leave = () => {
      depth = Math.max(0, depth - 1);
      if (!depth) setDragging(false);
    };
    const drop = (e: DragEvent) => {
      e.preventDefault();
      depth = 0;
      setDragging(false);
      const dt = e.dataTransfer;
      if (dt) {
        const p = fromDrop(dt);
        onSource(() => p, 'drop');
      }
    };
    window.addEventListener('dragenter', enter);
    window.addEventListener('dragover', over);
    window.addEventListener('dragleave', leave);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragenter', enter);
      window.removeEventListener('dragover', over);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('drop', drop);
    };
  }, [onSource]);

  const pickFolder = () => {
    if (canPickDirectory()) onSource(pickDirectory, 'folder');
    else folderInput.current?.click();
  };

  const btn = 'inline-flex items-center gap-2 rounded-full border-0 px-6 py-4 text-lg font-black transition-transform hover:scale-[1.03] active:scale-95';

  return (
    <div className="min-h-[100dvh] overflow-x-hidden" style={{ background: pal.bg, color: pal.ink }}>
      <section className="relative flex min-h-[100dvh] flex-col items-center justify-center px-6 pb-16 pt-24 text-center">
        <div className="absolute inset-0 overflow-hidden">
          <ShapeField seed={11} pal={pal} />
          <div className="grain" />
        </div>

        <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between px-5 py-4">
          <span className="kicker text-sm">{t.appName}</span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setSharing(true)}
              className="inline-flex items-center gap-2 rounded-full border-0 bg-white/10 px-4 py-2 text-sm font-bold text-inherit backdrop-blur"
              aria-label={t.share.site.button}
              title={t.share.site.button}
            >
              <Icon as={Share2} />
              <span className="max-[380px]:hidden">{t.common.share}</span>
            </button>
            {/* A real link to the other language's page, so search engines can follow it. */}
            <a
              href={t.common.languageTag === 'he' ? 'he/' : '../'}
              hrefLang={t.common.languageTag}
              onClick={(e) => {
                e.preventDefault();
                onToggleLang();
              }}
              className="rounded-full border-0 bg-white/10 px-4 py-2 text-sm font-bold text-inherit no-underline backdrop-blur"
              aria-label={t.common.languageName}
              title={t.common.languageName}
              lang={t.common.languageTag}
            >
              {t.common.language}
            </a>
          </div>
        </div>

        <div className="relative z-10 max-w-3xl">
          <h1 className="display text-[clamp(52px,11vw,132px)]">
            {/* The words people search for, above the headline. */}
            <Rise as="span" className="kicker mb-5 block text-[clamp(13px,1.7vw,16px)] leading-snug tracking-[0.08em]" style={{ color: pal.accent2 }}>
              {t.landing.eyebrow(seasonYear())}
            </Rise>
            <Words text={t.landing.title1} />
            <br />
            <span style={{ color: pal.accent }}>
              <Words text={t.landing.title2} delay={0.35} />
            </span>
          </h1>
          <Rise delay={0.7} className="mx-auto mt-6 max-w-xl text-[clamp(17px,2.2vw,21px)] font-medium leading-relaxed opacity-90">
            {t.landing.sub}
          </Rise>

          <Rise delay={1} className="mt-10 flex flex-wrap items-center justify-center gap-3">
            <button className={btn} style={{ background: pal.accent, color: pal.bg }} onClick={pickFolder}>
              <Icon as={FolderOpen} /> {t.landing.pickFolder}
            </button>
            <button className={btn} style={{ background: pal.ink, color: pal.bg }} onClick={() => zipInput.current?.click()}>
              <Icon as={FileArchive} /> {t.landing.pickZip}
            </button>
          </Rise>
          <Rise delay={1.15} className="mt-4 text-sm opacity-75">
            {t.landing.drop}
          </Rise>
          <Rise delay={1.2} className="mt-3 text-[15px]">
            <button onClick={() => setReminding('landing_hero')} className="inline-flex flex-wrap items-center justify-center gap-x-1.5 border-0 bg-transparent p-0 text-inherit">
              <span style={{ color: pal.accent2 }}>
                <Icon as={BellRing} />
              </span>
              <span className="opacity-85">{t.remind.heroAsk}</span>
              <span className="font-black underline underline-offset-4">{t.remind.heroAction}</span>
            </button>
          </Rise>
          <Rise delay={1.3} className="mt-6 flex flex-wrap justify-center gap-3">
            <button onClick={onDemo} className="inline-flex items-center gap-2 rounded-full border-2 bg-transparent px-5 py-2.5 text-base font-bold text-inherit" style={{ borderColor: `${pal.ink}55` }}>
              <Icon as={Sparkles} /> {t.landing.demo}
            </button>
            {onDev && (
              <button onClick={onDev} className="inline-flex items-center gap-2 rounded-full border-2 border-dashed bg-transparent px-5 py-2.5 text-base font-bold text-inherit" style={{ borderColor: pal.accent2 }}>
                <Icon as={Wrench} /> {t.landing.dev}
              </button>
            )}
          </Rise>

          {error && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mx-auto mt-8 max-w-lg rounded-2xl px-5 py-4 text-base font-semibold" style={{ background: pal.accent2, color: pal.bg }}>
              {error}
            </motion.div>
          )}
        </div>

        <input
          ref={folderInput}
          type="file"
          className="hidden"
          {...{ webkitdirectory: '' }}
          multiple
          onChange={(e) => {
            const files = e.target.files;
            if (files?.length) onSource(async () => fromFileList(files), 'folder_upload');
            e.target.value = '';
          }}
        />
        <input
          ref={zipInput}
          type="file"
          accept=".zip,application/zip"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onSource(() => fromZip(f), 'zip');
            e.target.value = '';
          }}
        />
      </section>

      <section className="relative z-10 mx-auto max-w-5xl px-6 pb-16">
        <h2 className="display mb-7 text-[clamp(36px,5vw,52px)]">{t.landing.discoverTitle}</h2>
        <ul className="m-0 grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3">
          {t.landing.discover.map((d, i) => (
            <li key={d.title} className="rounded-[24px] p-6" style={{ background: 'rgba(255,255,255,0.08)' }}>
              <span className="grid h-11 w-11 place-items-center rounded-full text-[20px]" style={{ background: i % 2 ? pal.accent2 : pal.accent, color: pal.bg }}>
                <Icon as={DISCOVER_ICONS[i] ?? Sparkles} />
              </span>
              <h3 className="mt-4 text-xl font-black">{d.title}</h3>
              <p className="mt-1.5 text-[16px] font-medium leading-snug opacity-85">{d.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="relative z-10 mx-auto grid max-w-5xl gap-6 px-6 pb-16 md:grid-cols-2">
        <div className="rounded-[28px] p-7" style={{ background: pal.accent, color: pal.bg }}>
          <h2 className="display text-4xl">{t.landing.privacyTitle}</h2>
          <ul className="mt-5 space-y-3 text-[17px] font-semibold leading-snug">
            {t.landing.privacy.map((p) => (
              <li key={p} className="flex gap-3">
                <Icon as={Check} className="mt-[3px] text-[18px]" strokeWidth={3} />
                <span>{p}</span>
              </li>
            ))}
            <li className="flex gap-3">
              <Icon as={Check} className="mt-[3px] text-[18px]" strokeWidth={3} />
              {telemetry === 'none' ? (
                <span>{t.landing.noTelemetry}</span>
              ) : (
                <span>
                  {t.landing.telemetry[telemetry]}{' '}
                  <button
                    className="cursor-pointer border-0 bg-transparent p-0 font-black text-inherit underline underline-offset-4"
                    onClick={() => {
                      setTelemetryOptOut(telemetry !== 'off');
                      setTelemetry(telemetryMode());
                    }}
                  >
                    {telemetry === 'off' ? t.landing.telemetry.turnOn : t.landing.telemetry.turnOff}
                  </button>
                </span>
              )}
            </li>
          </ul>
        </div>
        <div className="rounded-[28px] p-7" style={{ background: 'rgba(255,255,255,0.08)' }}>
          <h2 className="display text-4xl">{t.landing.howTitle}</h2>
          <ol className="mt-5 space-y-3 text-[17px] font-medium leading-snug">
            {t.landing.how.map((p, i) => (
              <li key={p} className="flex gap-3">
                <span className="display grid h-8 w-8 shrink-0 place-items-center rounded-full text-lg" style={{ background: pal.accent2, color: pal.bg }}>
                  {i + 1}
                </span>
                <span>{p}</span>
              </li>
            ))}
          </ol>
          <button
            onClick={() => setReminding('landing_how')}
            className="mt-6 inline-flex items-center gap-2 rounded-full border-0 px-5 py-3 text-[16px] font-black transition-transform active:scale-95"
            style={{ background: pal.accent2, color: pal.bg }}
          >
            <Icon as={BellRing} /> {t.remind.button}
          </button>
          <a href={GUIDE_PATH} className="mt-5 flex w-fit items-center gap-2 text-[17px] font-black text-inherit underline underline-offset-4">
            {t.landing.guideLink} <Icon as={t.dir === 'rtl' ? ArrowLeft : ArrowRight} />
          </a>
        </div>
      </section>

      <section className="relative z-10 mx-auto max-w-3xl px-6 pb-16">
        <h2 className="display mb-7 text-[clamp(36px,5vw,52px)]">{t.landing.faqTitle}</h2>
        <div className="space-y-3">
          {t.landing.faq.map((f) => (
            <details key={f.q} className="group rounded-[20px] px-6 py-4" style={{ background: 'rgba(255,255,255,0.08)' }}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-black [&::-webkit-details-marker]:hidden">
                {f.q}
                <Icon as={ChevronDown} className="opacity-70 transition-transform group-open:rotate-180" />
              </summary>
              <p className="mb-1 mt-3 text-[16px] font-medium leading-relaxed opacity-90">
                {f.a}
                {f.guide && (
                  <>
                    {' '}
                    <a href={GUIDE_PATH} className="font-black text-inherit underline underline-offset-4">
                      {t.landing.guideLink}
                    </a>
                  </>
                )}
              </p>
            </details>
          ))}
        </div>
      </section>

      <SiteShare from="landing" pal={pal} className="relative z-10 mx-auto max-w-3xl px-6 pb-16" />

      <SiteFooter className="relative z-10 px-6 pb-20" />
      <ShareSheet open={sharing} onClose={() => setSharing(false)} from="landing_header" pal={pal} />
      <ReminderSheet open={!!reminding} onClose={() => setReminding(null)} from={reminding ?? ''} pal={pal} />

      {dragging && (
        <div className="pointer-events-none fixed inset-4 z-50 grid place-items-center rounded-[36px] border-4 border-dashed" style={{ borderColor: pal.accent, background: `${pal.bg}dd` }}>
          <div className="display text-6xl" style={{ color: pal.accent }}>
            {t.landing.dropHere}
          </div>
        </div>
      )}
    </div>
  );
}
