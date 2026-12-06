# Unrolled: your year on X, unrolled

A Wrapped-style story built from your own X (Twitter) archive. Pick the archive folder (or the zip X sent you) and get an animated, interactive year in review: your people, your words, your hours, your best posts, a 16-type persona, quizzes, share cards, and a dashboard to dig deeper.

Everything runs in your browser. The archive is never uploaded anywhere, and the app makes no network requests to other sites.

Hebrew (RTL) and English, chosen from the browser language, with a toggle.

> Not affiliated with X Corp.

## Using it

1. Download your archive from X: **Settings → Your account → Download an archive of your data**. X emails a link when it is ready (it can take a day or more).
2. Unzip it, or keep the zip.
3. Open the app and either:
   - **Pick the archive folder** (Chrome / Edge / Opera). With this option the app can also save all your share cards into an `Unrolled-<year>` folder inside the archive.
   - **Open the zip** (any browser). Only the few files the app needs are read from it, so multi-GB zips are fine.
   - **Drag the folder or zip** anywhere on the page.

The story opens on the year the archive was generated. The end of the story, and the dashboard, let you switch to any earlier year or to "All time", and change the time zone.

No archive at hand? **Try a sample archive** builds a synthetic one.

## What it reads, and what it never reads

The app only opens a whitelist of files: posts (`tweets.js`, `community-tweet.js`), likes, account creation date, profile (bio and avatar), followers / following, blocks / mutes, Grok chat messages you wrote, Community Notes and ratings, and handle changes.

It never opens direct messages, email addresses, phone numbers, age info, IP logs or login history. A strict Content-Security-Policy in the production build blocks requests to any other origin.

Some numbers come with caveats, which the app states:
- Like and repost counts on your posts are as of the day the archive was made.
- The archive has no date for when you liked something. The app uses the liked post's own date (decoded from its ID), so likes are shown as approximate (≈).
- Followers, following, blocks and mutes have no dates, so they are shown as current totals.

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

Archive folders (`twitter-*/`), zips and `.env.local` are git-ignored. Keep it that way: an archive is private data.

## Deploying

It is a static site with no backend. Build with `npm run build` and serve `dist/` from any static host. Asset URLs are relative (`base: './'`), so it works from a sub-path too.

- **GitHub Pages**: the workflow in `.github/workflows/deploy.yml` tests, builds and publishes on every push to `main`. Once, in the repo: **Settings → Pages → Build and deployment → Source: GitHub Actions**. The site is then at `https://<user>.github.io/<repo>/`.
- **Vercel**: import the repo; framework preset "Vite" (build `npm run build`, output `dist`).
- **Netlify**: build command `npm run build`, publish directory `dist`.
- **Any other host or CDN**: upload the contents of `dist/`.

## How it is built

| Folder | What is in it |
| --- | --- |
| `src/archive` | Archive sources (folder picker, file input, drag & drop, zip, dev server), `manifest.js` discovery, `window.YTD` parsing |
| `src/worker` | A Web Worker that parses and normalizes the archive and answers stats queries |
| `src/stats` | Time-zone-aware stats, Hebrew/English text analysis, persona, insights |
| `src/story` | The story player and the slides |
| `src/explore` | The dashboard (day and word explorers) |
| `src/share` | 1080×1920 PNG share cards and "save all" |
| `src/i18n` | All copy in English and gender-neutral Hebrew |

Stack: React 19, TypeScript, Vite, Tailwind CSS v4, Motion, zip.js, html-to-image, Rubik (self-hosted).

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
