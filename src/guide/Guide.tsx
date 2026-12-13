// "How to download your X archive": a plain page, rendered to HTML at build time
// (src/seo/prerender.tsx) and served without any JavaScript.

import { ArrowLeft, ArrowRight, BellRing } from 'lucide-react';
import { useI18n } from '../i18n';
import { GUIDE_PATH } from '../site';
import { Icon } from '../ui/Icon';
import { SiteShare } from '../share/ShareSheet';
import { SiteFooter } from '../ui/SiteFooter';
import { PALETTES } from '../ui/theme';

// The page sits at /download-twitter-archive/ and /he/download-twitter-archive/,
// so its home page is one level up and the other language is next door.
const HOME = '../';
const OTHER_LANG = { en: `../he/${GUIDE_PATH}`, he: `../../${GUIDE_PATH}` };

/**
 * The Hebrew steps quote X's English menu names in parentheses, "(Settings and privacy)".
 * Each is set as its own left-to-right run, so its parentheses stay in place when a line wraps.
 */
function withEnglishNames(text: string) {
  return text.split(/(\([A-Za-z][^()]*\))/).map((part, i) =>
    i % 2 ? (
      <span key={i} dir="ltr">
        {part}
      </span>
    ) : (
      part
    ),
  );
}

export function Guide() {
  const { t, lang } = useI18n();
  const g = t.guide;
  const pal = PALETTES.grape;
  const Arrow = t.dir === 'rtl' ? ArrowLeft : ArrowRight;
  const tile = { background: 'rgba(255,255,255,0.08)' };
  const cta = (
    <a href={HOME} className="mt-8 inline-flex items-center gap-2 rounded-full px-6 py-4 text-lg font-black no-underline" style={{ background: pal.accent, color: pal.bg }}>
      {g.cta} <Icon as={Arrow} />
    </a>
  );
  return (
    <div className="min-h-[100dvh] overflow-x-hidden" style={{ background: pal.bg, color: pal.ink }}>
      <header className="mx-auto flex max-w-3xl items-center justify-between px-6 py-5">
        <a href={HOME} className="kicker text-sm text-inherit no-underline" title={g.home}>
          {t.appName}
        </a>
        <a
          href={OTHER_LANG[lang]}
          hrefLang={t.common.languageTag}
          lang={t.common.languageTag}
          title={t.common.languageName}
          className="rounded-full bg-white/10 px-4 py-2 text-sm font-bold text-inherit no-underline"
        >
          {t.common.language}
        </a>
      </header>

      <main className="mx-auto max-w-3xl px-6 pb-16">
        <h1 className="display mt-8 text-[clamp(40px,7vw,72px)]">{g.title}</h1>
        <p className="mt-6 text-[19px] font-medium leading-relaxed opacity-90">{g.intro}</p>
        {cta}

        <h2 className="display mb-6 mt-16 text-[clamp(30px,4.5vw,44px)]">{g.stepsTitle}</h2>
        <ol className="m-0 list-none space-y-4 p-0">
          {g.steps.map((s, i) => (
            <li key={s.title} className="flex gap-4 rounded-[24px] p-6" style={tile}>
              <span className="display grid h-10 w-10 shrink-0 place-items-center rounded-full text-xl" style={{ background: pal.accent2, color: pal.bg }}>
                {i + 1}
              </span>
              <div>
                <h3 className="text-xl font-black">{s.title}</h3>
                <p className="mb-0 mt-1.5 text-[17px] font-medium leading-relaxed opacity-90">{withEnglishNames(s.body)}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap items-center gap-x-6">
          {cta}
          {/* The page has no JavaScript: the home page opens the reminder. */}
          <a href={`${HOME}#remind`} className="mt-8 inline-flex items-center gap-2 text-[17px] font-black text-inherit underline underline-offset-4">
            <Icon as={BellRing} /> {t.remind.guideLink}
          </a>
        </div>

        <h2 className="display mb-6 mt-16 text-[clamp(30px,4.5vw,44px)]">{g.tipsTitle}</h2>
        <div className="space-y-4">
          {g.tips.map((tip) => (
            <section key={tip.q} className="rounded-[24px] p-6" style={tile}>
              <h3 className="text-xl font-black">{tip.q}</h3>
              <p className="mb-0 mt-1.5 text-[17px] font-medium leading-relaxed opacity-90">{tip.a}</p>
            </section>
          ))}
        </div>

        <SiteShare from="guide" interactive={false} pal={pal} className="mt-16" />
      </main>

      <SiteFooter className="px-6 pb-16" />
    </div>
  );
}
