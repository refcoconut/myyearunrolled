# Unrolled: your year on X, unrolled

**Try it: [myyearunrolled.com](https://myyearunrolled.com)** · [בעברית](https://myyearunrolled.com/he/)

A Wrapped-style story built from your own X (Twitter) archive. Pick the archive folder (or the zip X sent you) and get an animated, interactive year in review: your people, your words, your hours, your best posts, a 16-type persona, quizzes, share cards, and a dashboard to dig deeper.

Everything runs in your browser. The archive is never uploaded anywhere. The only other site the app may talk to is PostHog, for anonymous usage counts and error reports that never include anything from the archive (see [Telemetry](#telemetry)); people can turn that off on the first screen.

Hebrew (RTL) and English, chosen from the browser language, with a toggle.

> Made by Refael Cohen. Unrolled is an independent project and has no connection to X or Twitter: X Corp. did not make, endorse or sponsor it. X and Twitter are trademarks of X Corp.

## Using it

1. Download your archive from X: **Settings → Your account → Download an archive of your data**. X emails a link when it is ready (it can take a day or more). The site has a step-by-step guide at `/download-twitter-archive/` (Hebrew: `/he/download-twitter-archive/`).
2. Unzip it, or keep the zip.
3. Open the app and either:
   - **Pick the archive folder** (Chrome / Edge / Opera). With this option the app can also save all your share cards into an `Unrolled-<year>` folder inside the archive.
   - **Open the zip** (any browser). Only the few files the app needs are read from it, so multi-GB zips are fine.
   - **Drag the folder or zip** anywhere on the page.

The story opens on the year the archive was generated, or on the year before when the archive is from January or February, so a fresh archive does not unroll a few weeks. The end of the story, and the dashboard, let you switch to any earlier year or to "All time", and change the time zone.

Every card has a **Share** button. It opens a sheet with the card and these options:
- **Share image**: the device's share sheet, on phones and some computers. This is how the card itself reaches Instagram, WhatsApp or the X app.
- **Download** and **Copy image**.
- **Post links** for X, WhatsApp, Telegram, Facebook, Threads, Bluesky, Reddit and email. Networks take only text and a link from a website. So on a computer, picking a network also copies the image, ready to paste into the post.

The quizzes (busiest month, top person, most liked post) can be shared too, as **the question** (the options, without the answer, for friends to guess) or **the answer**. They are not part of "save all cards".

The first screen and the guide page also have a **Share Unrolled** section, with the same links and a short message about the site.

No archive at hand? **Try a sample archive** builds a synthetic one, in the language of the interface. Switching language while it is open rebuilds it in the other language, with the same numbers.

## What it reads, and what it never reads

The app only opens a whitelist of files: posts (`tweets.js`, `community-tweet.js`), likes, account creation date, profile (bio and avatar), followers / following, blocks / mutes, Grok chat messages you wrote, Community Notes and ratings, and handle changes.

It never opens direct messages, email addresses, phone numbers, age info, IP logs or login history. A strict Content-Security-Policy in the production build blocks requests to any other origin, except the PostHog host when telemetry is set up.

Some numbers come with caveats, which the app states:
- Like and repost counts on your posts are as of the day the archive was made.
- The archive has no date for when you liked something. The app uses the liked post's own date (decoded from its ID), so likes are shown as approximate (≈).
- Followers, following, blocks and mutes have no dates, so they are shown as current totals.
- A year that is still running is compared with the same dates of the year before (1 January to the day the archive was made), not with the whole year.
- In the year the account was opened, days are counted from the day it was opened.

## Telemetry

Optional, anonymous, and off unless a PostHog project key is set at build time. It is always off on the dev server.

**What is sent**
- Usage events, at most about a dozen per visit: `$pageview`, `archive_opened` (how it was opened: folder, zip, drop or sample, and how many seconds it took), `archive_failed` (how, and whether it had no posts or could not be read), `story_progress` (25, 50, 75%), `story_completed`, `story_exited` (at which slide id), `story_replayed`, `dashboard_opened`, `year_changed` (latest, earlier or all), `language_changed`, `timezone_changed` (not which zone), `card_shared` (which slide id, how: `native` share sheet, `download`, `copy_image`, `copy_link` or the network picked, and for a quiz whether the `question` or the `answer` was shared), `cards_saved`, `site_shared` (how, and from where: the `landing_header` button or the `landing` section).
- Error reports (`$exception`) with the error type, a scrubbed message and stack frames on the site's own scripts, plus the last few log lines.
- Logs: `log.warn` and `log.error` go to PostHog Logs (for example, "archive file skipped: likes"). `log.debug` and `log.info` stay in the browser and only appear as context in the next error report.
- With every event: the UI language, the browser's language code (`he`, `en`), the app version, browser, OS and device type (as PostHog reads them from the user agent), the referring site's domain, and the page address (without its query on events; the app's addresses never hold personal data).

**What is never sent**
- Anything from the archive: posts, words, names, handles, file or folder names, counts, the persona.
- The time zone, screen size, referrer path or click ids.
- A lasting identifier. Nothing is written to cookies or storage. The SDK keeps a random id in memory for one page load, so two visits cannot be linked.
- The IP address is not stored and not used for a location (see the PostHog settings below). Any request reveals an address to the server it reaches, so "not stored" is the honest promise.

Error text is scrubbed before it leaves, because errors can quote their input (a JSON error quotes the text it failed on): quoted fragments, handles, long numbers and ids, emails, links, paths and text in non-Latin scripts are removed. See `src/telemetry/sanitize.ts` and its tests.

**Who is counted**
- A **Turn off** link on the first screen stops everything at once and is remembered (`unrolled.telemetry` in local storage, which holds only that choice).
- A browser that sends Do Not Track or Global Privacy Control gets error reports only, no usage events.

**Setting it up** (maintainers)
1. Create a free PostHog Cloud project (EU or US region).
2. In the project settings, turn on **Discard client IP data**. Leave session replay, autocapture, heatmaps and surveys off: the app turns them off too, but the setting makes it explicit.
3. In the GitHub repository: **Settings → Secrets and variables → Actions → Variables**, add `POSTHOG_KEY` with the project API key (`phc_…`). It is a public, write-only key, which is why it is a variable and not a secret. For the US region, also add `POSTHOG_HOST` = `https://us.i.posthog.com`.
4. Deploy again. Without the variable the build has no telemetry, and the Content-Security-Policy allows no other origin.

The SDK (`posthog-js`, the slim build with only error tracking and logs) is loaded lazily in its own chunk after the page is up, and it never loads scripts from PostHog. PostHog's free tier covered 1M events and 100K error reports a month at the time of writing; at about a dozen events per visit that is tens of thousands of visits a month. If you add a payment card, set billing limits in PostHog.

**The app never waits for it.** Every call returns at once and nothing in the app reads an answer from PostHog. The SDK sends in the background, and an error it throws is dropped (`safely()` in `src/telemetry/index.ts`). So when PostHog is slow, busy (429), down (5xx), blocked by an ad blocker or never answers, some counts are lost and the app works exactly the same. Browser runs with each of those failures loaded the story just as fast, shared cards, and showed no errors.

### Analytics summary

`.github/workflows/analytics-summary.yml` posts a short summary of the counts to a webhook every few days, in Hebrew. It covers visits, archives opened (real and sample), finished stories, dashboard visits, shares, errors and failed loads, each compared with the period before. It runs `scripts/analytics-summary.ts` once a day, at 06:17 UTC, and sends on every `SUMMARY_EVERY_DAYS`-th day (default 5); the summary covers that many days.

It only reads from PostHog, through the query API, and never builds or deploys the site. It has its own concurrency group, so it cannot hold up a deploy, and the site does not depend on it. If PostHog does not answer, it tries again three times (honoring `Retry-After`). If PostHog still fails, it posts a short "could not read the data this time" note and marks the run as failed, which makes GitHub email you.

Setting it up, in the GitHub repository (**Settings → Secrets and variables → Actions**):
- Secret `POSTHOG_PERSONAL_API_KEY`: a PostHog personal API key (**Settings → Personal API keys**) with only the **Query: Read** scope, limited to this project.
- Secret `SUMMARY_WEBHOOK_URL`: where to post. The format is chosen from the address:
  - Slack (`hooks.slack.com`): `{text}`.
  - Discord (`discord.com/api/webhooks/…`): `{content}`.
  - Telegram (`https://api.telegram.org/bot<token>/sendMessage?chat_id=<id>`): `{text}`.
  - Anything else (Make, Zapier, n8n, your own server): JSON with `status` (`ok`), `text`, `from`, `to`, `days` and each count as `{current, previous}`. When PostHog could not be read, it gets `status` `failed`, `text`, `days` and `to` only.
- Secret `SUMMARY_WEBHOOK_TOKEN` (optional): sent as `Authorization: Bearer <token>` to an address of your own (not to Slack, Discord or Telegram). In n8n, protect the Webhook node with **Header Auth**: name `Authorization`, value `Bearer <token>`. Then the address alone is not enough to post to it.
- Variable `POSTHOG_PROJECT_ID`: the project's number (**PostHog → Settings → Project**).
- Variable `SUMMARY_EVERY_DAYS` (optional): for example `5` or `10`, or `1` for a row a day when the webhook stores the counts.

Until the two secrets are set, each daily run just says it is not set up and stops. To send one now: **Actions → Analytics summary → Run workflow**. GitHub pauses scheduled workflows in a public repository after 60 days without activity; re-enabling the workflow on the Actions tab resumes it.

## Development

Requires Node 20+.

```bash
npm install
npm run dev        # http://localhost:5199
```

To test against a real archive without picking it every time, create `.env.local`:

```
ARCHIVE_DIR=./twitter-<date>-<id>
```

Then open `http://localhost:5199/?dev` (dev server only). Useful query flags:
- `?demo`: load the sample archive
- `?year=2021` or `?year=all`
- `?slide=persona`: jump to a slide by id (see `src/story/slides/*`)
- `?pause`: start paused

Other scripts:

```bash
npm test           # unit tests (Vitest)
npm run typecheck
npm run stats -- ./twitter-… 2026 Asia/Jerusalem   # the same pipeline in Node, printed as JSON
npm run build      # static site in dist/
```

The archive guide pages exist only in the build (see [Search engines and link previews](#search-engines-and-link-previews)); to see them, run `npm run build` and then `npm run preview`.

Archive folders (`twitter-*/`), zips and `.env.local` are git-ignored. Keep it that way: an archive is private data.

## Deploying

It is a static site with no backend. Build with `npm run build` and serve `dist/` from any static host. Asset URLs are relative (`base: './'`), so it works from a sub-path too.

- **GitHub Pages**: the workflow in `.github/workflows/deploy.yml` tests, builds and publishes on every push to `main` that changes the site (a push that only touches the README, the license, the tests or the analytics summary does not deploy). Each build gives the site's files new names, so a tab opened before a deploy can no longer load the parts it loads on first use; when that happens while opening an archive, the page reloads once and asks for the archive again (`src/update.ts`). Once, in the repo: **Settings → Pages → Build and deployment → Source: GitHub Actions**. The site is then at `https://<user>.github.io/<repo>/`.
- **Vercel**: import the repo; framework preset "Vite" (build `npm run build`, output `dist`).
- **Netlify**: build command `npm run build`, publish directory `dist`.
- **Any other host or CDN**: upload the contents of `dist/`.

### Search engines and link previews

`npm run build` ends with a prerender step (`src/seo/prerender.tsx`) that writes:

- `dist/index.html` (English) and `dist/he/index.html` (Hebrew), each with its own title, description, canonical URL, `hreflang` links to the other, Open Graph and X card tags, and `WebSite` / `WebApplication` / `FAQPage` structured data. The landing page (including "what you'll discover" and the questions) is rendered into the HTML, for crawlers and previews that do not run JavaScript; CSS hides it and the app replaces it on start.
- `dist/download-twitter-archive/` and `dist/he/download-twitter-archive/`: how to download the archive from X (`src/guide/Guide.tsx`), with `HowTo` structured data. These are plain pages with no JavaScript.
- `robots.txt` and `sitemap.xml`, listing all four pages.

The site's address comes from `SITE_URL` (default `https://myyearunrolled.com`); set it in the build environment if you host it elsewhere. Share cards print the address too: that one is `SITE_URL` in `src/site.ts`. The share preview images are `public/og-en.png` and `public/og-he.png` (1200×630). The page title names the year people are looking back on: the current year from November, the previous year until then.

To keep the first load small, the story, the dashboard and the share cards (`src/viewer.ts`) are a separate chunk, fetched when an archive starts loading.

The Hebrew page lives at `/he/`. Opening it shows Hebrew; switching language moves the address between `/` and `/he/`, so reloads and shared links keep the language.

## How it is built

| Folder | What is in it |
| --- | --- |
| `src/archive` | Archive sources (folder picker, file input, drag & drop, zip, dev server), `manifest.js` discovery, `window.YTD` parsing |
| `src/worker` | A Web Worker that parses and normalizes the archive and answers stats queries |
| `src/stats` | Time-zone-aware stats, Hebrew/English text analysis, persona, insights |
| `src/story` | The story player and the slides |
| `src/explore` | The dashboard (day and word explorers) |
| `src/share` | 1080×1920 PNG share cards, "save all", the share sheet and the share links |
| `src/telemetry` | Anonymous usage events, error reports and the logger, with the scrubbing rules |
| `src/landing` | The first screen: archive picking, what you'll discover, privacy, questions |
| `src/guide` | The "how to download your archive" page (static, built by the prerender step) |
| `scripts` | `stats-cli.ts` (the stats pipeline in Node) and `analytics-summary.ts` (the scheduled summary) |
| `src/seo` | Build-time prerender of the home and guide pages in both languages, their metadata, `robots.txt` and the sitemap |
| `src/i18n` | All copy in English and gender-neutral Hebrew |

Stack: React 19, TypeScript, Vite, Tailwind CSS v4, Motion, zip.js, html-to-image, Rubik (self-hosted), Lucide and Simple Icons, posthog-js (optional telemetry).

### Book comparisons ("that's like writing all of Harry Potter twice")

The "You wrote N words" slide compares the total with a well-known book or text. The list is [`src/stats/books.csv`](src/stats/books.csv): UTF-8, and it opens in Numbers or Excel.

| Column | Meaning |
| --- | --- |
| `id` | Unique key |
| `lang` | `he`, `en` or `arc` (Aramaic): the language the words were counted in. Aramaic goes with the Hebrew list |
| `kind` | `book`, `series`, `text`, `speech`, `document`, `scripture`, `prayer`, `poem`, `anthem` or `song`. The kind decides the phrasing (see below). An unknown kind is shown as plain text |
| `title_he`, `title_en` | Display titles |
| `author_he`, `author_en` | Shown in small type under the comparison, with the word count |
| `words` | The word count, digits only (commas are fine) |
| `basis` | How the number was found (for reference; not read by the app) |
| `source` | Where the number comes from; separate several URLs with ` ; ` (not read by the app) |
| `verified` | Optional. When the column is there, only rows with `yes` are used |
| `notes` | Disagreements between sources and what is left to check (not read by the app) |
| `is_book` | `TRUE` for books, `FALSE` for short texts. Short texts are used only when no book fits; empty means a book |
| `known_he` | `TRUE` for books well known to Hebrew readers, in any language (Harry Potter, 1984, the Tanakh). For people who write in Hebrew these come first; empty means not marked. Not used for short texts |

**How titles read in a sentence:**

| Kind | Hebrew | English |
| --- | --- | --- |
| `book` | `"1984"`; `מהספר "1984"` in "half of" and similar | `“1984”` |
| `series` | `כל ספרי הארי פוטר` | `the whole Harry Potter series` |
| `text`, `document`, `scripture`, `prayer` | As written (`מגילת העצמאות`) | `the` is added to documents, and a leading `The` is lowercased (`the Balfour Declaration`); write the article into `text` titles yourself |
| `speech` | As written if it starts with `נאום`, otherwise `הנאום "…"` | `the Gettysburg Address`, `John F. Kennedy's Inaugural Address`, `the “I Have a Dream” speech` |
| `poem`, `song`, `anthem` | `השיר "…"` / `ההמנון "…"` (a trailing `(…)` is dropped; a title starting with `שיר` stays as written) | `“…”` |

**Which row is picked**, from the first group that has a fit:

- **People who write mostly in Hebrew:**
  1. Books marked `known_he`, in any language.
  2. Other Hebrew books.
  3. Hebrew and Aramaic short texts.
  4. English books.
  5. English short texts.
- **Everyone else:**
  1. Books in the language most of that year's words were written in.
  2. Short texts in that language.
  3. Books in the other language.
  4. Short texts in the other language.

When the item's language differs from the posts', a short note says so. `compareWords` in `src/stats/books.ts` prefers whole multiples (2–10 times, smaller is better), "about as long as", "more than", and half, third or quarter. When nothing fits, the slide falls back to novels or pages.

## Known gaps

- The folder picker needs Chrome, Edge or Opera. Safari and Firefox use the folder upload fallback or the zip; these were not tested automatically.
- The parsed archive is not cached between visits, so it is read again on each visit.

## License

[MIT](LICENSE) © Refael Cohen.
