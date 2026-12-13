// Sends a short summary of the site's anonymous usage counts to a webhook, every few days.
// Run by .github/workflows/analytics-summary.yml once a day; it sends only on every Nth day
// (SUMMARY_EVERY_DAYS), or whenever it is started by hand.
//
// It only reads from PostHog, through the query API, with a read-only personal key. It has
// no part in the site: the site never waits for analytics, so nothing here can slow it down
// or break it. If PostHog is busy or down, this script retries a few times, then reports the
// failure to the webhook and to the workflow run, and the site carries on as usual.
//
// Plain TypeScript with no packages, so Node runs it directly (node --experimental-strip-types).
//
// Environment:
//   POSTHOG_PERSONAL_API_KEY  secret, a personal API key with the "Query: Read" scope only
//   POSTHOG_PROJECT_ID        the project's number (PostHog: Settings, Project, Project ID)
//   POSTHOG_HOST              the ingestion host the site uses (https://us.i.posthog.com);
//                             the API host is derived from it. POSTHOG_API_HOST overrides.
//   SUMMARY_WEBHOOK_URL       secret, where to post. Slack, Discord and Telegram get their
//                             own format; any other address gets JSON (text and numbers).
//   SUMMARY_WEBHOOK_TOKEN     optional secret. When set, any other address (n8n, Make, your
//                             own server) also gets it as "Authorization: Bearer <token>", so
//                             the address alone is not enough to post to it.
//   SUMMARY_EVERY_DAYS        how often, in days (default 5). The summary covers that many days.
//   SUMMARY_FORCE=1           send today, whatever the day.
//   SUMMARY_DRY_RUN=1         print the message instead of posting it.

import { pathToFileURL } from 'node:url';

type Env = Record<string, string | undefined>;
type Fetch = typeof fetch;

export const DEFAULT_EVERY_DAYS = 5;
const DAY_MS = 86_400_000;

/** One row of the query: an event, an optional breakdown, its count now and in the period before. */
export interface Row {
  event: string;
  detail: string;
  current: number;
  previous: number;
}

/** Counts for the period and the one before it. */
export interface Count {
  current: number;
  previous: number;
}

export interface Summary {
  days: number;
  from: Date;
  to: Date;
  visits: Count;
  opened: Count;
  openedReal: Count;
  openedSample: Count;
  completed: Count;
  dashboard: Count;
  cardsShared: Count;
  cardsSaved: Count;
  siteShared: Count;
  errors: Count;
  loadFailed: Count;
}

/** Whether today is a sending day: every `every` days, counted from 1 January 1970 (UTC). */
export function isSendDay(now: Date, every: number): boolean {
  return Math.floor(now.getTime() / DAY_MS) % every === 0;
}

export function parseEvery(value: string | undefined): number {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 && n <= 90 ? n : DEFAULT_EVERY_DAYS;
}

/** The PostHog API host for an ingestion host: https://us.i.posthog.com → https://us.posthog.com. */
export function apiHost(env: Env): string {
  const explicit = env.POSTHOG_API_HOST?.trim();
  if (explicit) return explicit.replace(/\/+$/, '');
  const ingest = (env.POSTHOG_HOST?.trim() || 'https://us.i.posthog.com').replace(/\/+$/, '');
  return ingest.replace(/^https:\/\/(us|eu)\.i\.posthog\.com$/, 'https://$1.posthog.com');
}

/** Event counts for the last `days` days and the `days` before them, with a few breakdowns. */
export function buildQuery(days: number): string {
  if (!Number.isInteger(days) || days < 1) throw new Error('days must be a positive whole number');
  return `
SELECT
  event,
  multiIf(
    event = 'archive_opened', ifNull(toString(properties.source), ''),
    event = 'card_shared', ifNull(toString(properties.via), ''),
    event = 'site_shared', ifNull(toString(properties.via), ''),
    ''
  ) AS detail,
  countIf(timestamp >= now() - INTERVAL ${days} DAY) AS current,
  countIf(timestamp < now() - INTERVAL ${days} DAY) AS previous
FROM events
WHERE timestamp >= now() - INTERVAL ${days * 2} DAY
GROUP BY event, detail
ORDER BY current DESC
LIMIT 1000`.trim();
}

export function summarize(rows: Row[], days: number, now: Date): Summary {
  const sum = (keep: (r: Row) => boolean): Count =>
    rows.filter(keep).reduce((c, r) => ({ current: c.current + r.current, previous: c.previous + r.previous }), { current: 0, previous: 0 });
  const ev = (name: string) => sum((r) => r.event === name);
  const opened = ev('archive_opened');
  const openedSample = sum((r) => r.event === 'archive_opened' && r.detail === 'sample');
  const openedDev = sum((r) => r.event === 'archive_opened' && r.detail === 'dev');
  return {
    days,
    from: new Date(now.getTime() - days * DAY_MS),
    to: now,
    visits: ev('$pageview'),
    opened,
    openedReal: { current: opened.current - openedSample.current - openedDev.current, previous: opened.previous - openedSample.previous - openedDev.previous },
    openedSample,
    completed: ev('story_completed'),
    dashboard: ev('dashboard_opened'),
    cardsShared: ev('card_shared'),
    cardsSaved: ev('cards_saved'),
    siteShared: ev('site_shared'),
    errors: ev('$exception'),
    loadFailed: ev('archive_failed'),
  };
}

const num = (n: number) => n.toLocaleString('en-US');

/** "+12%", "-8%", "ללא שינוי", or "חדש" when there was nothing before. */
export function change({ current, previous }: Count): string {
  if (previous === 0) return current === 0 ? 'ללא שינוי' : 'חדש';
  const pct = Math.round(((current - previous) / previous) * 100);
  return pct === 0 ? 'ללא שינוי' : `${pct > 0 ? '+' : ''}${pct}%`;
}

const line = (label: string, c: Count) => `${label}: ${num(c.current)} (קודם: ${num(c.previous)}, ${change(c)})`;

/** The message, in Hebrew, as plain text that reads well in any app. */
export function formatMessage(s: Summary): string {
  const day = (d: Date) => d.toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric', timeZone: 'Asia/Jerusalem' });
  const rate = s.opened.current ? Math.round((s.completed.current / s.opened.current) * 100) : null;
  return [
    `סיכום Unrolled · ${s.days} הימים האחרונים (${day(s.from)}–${day(s.to)})`,
    '',
    line('ביקורים', s.visits),
    line('ארכיונים שנפתחו', s.opened),
    `  ארכיון אמיתי: ${num(s.openedReal.current)} · ארכיון לדוגמה: ${num(s.openedSample.current)}`,
    line('סטוריז שנצפו עד הסוף', s.completed) + (rate == null ? '' : ` · ${rate}% מהפתיחות`),
    line('כניסות לדשבורד', s.dashboard),
    line('כרטיסים ששותפו', s.cardsShared),
    line('שמירת כל הכרטיסים', s.cardsSaved),
    line('שיתופים של האתר', s.siteShared),
    line('שגיאות', s.errors),
    line('ארכיונים שלא נפתחו', s.loadFailed),
    '',
    'ההשוואה היא ל-' + s.days + ' הימים שלפני כן. הנתונים אנונימיים: ספירות בלבד.',
  ].join('\n');
}

type Service = 'slack' | 'discord' | 'telegram' | 'generic';

function service(url: string): Service {
  const host = new URL(url).hostname;
  if (host === 'hooks.slack.com') return 'slack';
  if (/(^|\.)discord(app)?\.com$/.test(host)) return 'discord';
  if (host === 'api.telegram.org') return 'telegram';
  return 'generic';
}

/**
 * The request body for the webhook, by where it points. Any other address gets the numbers too,
 * with status "ok"; when PostHog could not be read it gets status "failed", the day and the text.
 */
export function webhookBody(url: string, text: string, summary?: Summary, failure?: { days: number; at: Date }): Record<string, unknown> {
  const kind = service(url);
  if (kind === 'slack') return { text };
  if (kind === 'discord') return { content: text.slice(0, 2000) };
  if (kind === 'telegram') return { text, disable_web_page_preview: true };
  if (summary) {
    const { from, to, ...counts } = summary;
    return { status: 'ok', text, from: from.toISOString(), to: to.toISOString(), ...counts };
  }
  if (failure) return { status: 'failed', text, days: failure.days, to: failure.at.toISOString() };
  return { text };
}

/** Headers for the webhook. The token goes only to addresses of your own, never to Slack, Discord or Telegram. */
export function webhookHeaders(url: string, token?: string): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const t = token?.trim();
  if (t && service(url) === 'generic') headers.Authorization = `Bearer ${t}`;
  return headers;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Fetch with a few retries on rate limits, server errors and network errors. */
async function request(doFetch: Fetch, url: string, init: RequestInit, what: string, waits = [5_000, 20_000, 60_000]): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    let res: Response | null = null;
    let failure = '';
    try {
      res = await doFetch(url, { ...init, signal: AbortSignal.timeout(60_000) });
      if (res.ok) return res;
      failure = `HTTP ${res.status}`;
      if (res.status !== 429 && res.status < 500) throw new Error(`${what}: ${failure} ${(await res.text()).slice(0, 300)}`);
    } catch (e) {
      if (res && !res.ok && res.status !== 429 && res.status < 500) throw e;
      failure ||= (e as Error).message;
    }
    if (attempt >= waits.length) throw new Error(`${what}: ${failure}, after ${attempt + 1} tries`);
    const retryAfter = Number(res?.headers.get('retry-after'));
    const wait = Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter * 1000, 120_000) : waits[attempt];
    console.log(`${what}: ${failure}. Trying again in ${Math.round(wait / 1000)}s.`);
    await sleep(wait);
  }
}

export async function queryPostHog(env: Env, days: number, doFetch: Fetch = fetch, waits?: number[]): Promise<Row[]> {
  const url = `${apiHost(env)}/api/projects/${encodeURIComponent(env.POSTHOG_PROJECT_ID!.trim())}/query/`;
  const res = await request(
    doFetch,
    url,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.POSTHOG_PERSONAL_API_KEY!.trim()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: { kind: 'HogQLQuery', query: buildQuery(days) }, name: 'unrolled analytics summary' }),
    },
    'PostHog query',
    waits,
  );
  const data = (await res.json()) as { results?: unknown[][]; columns?: string[] };
  const cols = data.columns ?? ['event', 'detail', 'current', 'previous'];
  const at = (name: string) => cols.indexOf(name);
  return (data.results ?? []).map((r) => ({
    event: String(r[at('event')] ?? ''),
    detail: String(r[at('detail')] ?? ''),
    current: Number(r[at('current')]) || 0,
    previous: Number(r[at('previous')]) || 0,
  }));
}

export async function postWebhook(url: string, body: Record<string, unknown>, doFetch: Fetch = fetch, waits?: number[], token?: string): Promise<void> {
  await request(doFetch, url, { method: 'POST', headers: webhookHeaders(url, token), body: JSON.stringify(body) }, 'Webhook', waits);
}

export interface RunResult {
  status: 'not-configured' | 'not-today' | 'sent' | 'printed' | 'failed';
  message?: string;
}

export async function run(env: Env, now = new Date(), doFetch: Fetch = fetch, waits?: number[]): Promise<RunResult> {
  const dryRun = env.SUMMARY_DRY_RUN === '1';
  const required = ['POSTHOG_PERSONAL_API_KEY', 'POSTHOG_PROJECT_ID', ...(dryRun ? [] : ['SUMMARY_WEBHOOK_URL'])];
  const missing = required.filter((k) => !env[k]?.trim());
  if (missing.length) {
    console.log(`Not set up yet (missing ${missing.join(', ')}). Nothing to do.`);
    return { status: 'not-configured' };
  }
  const every = parseEvery(env.SUMMARY_EVERY_DAYS);
  if (env.SUMMARY_FORCE !== '1' && !isSendDay(now, every)) {
    let next = 1;
    while (!isSendDay(new Date(now.getTime() + next * DAY_MS), every)) next++;
    console.log(`Sends every ${every} days; the next one is in ${next} day(s).`);
    return { status: 'not-today' };
  }
  const webhook = env.SUMMARY_WEBHOOK_URL?.trim();
  const token = env.SUMMARY_WEBHOOK_TOKEN;
  let rows: Row[];
  try {
    rows = await queryPostHog(env, every, doFetch, waits);
  } catch (e) {
    const reason = (e as Error).message;
    console.error(reason);
    const text = `סיכום Unrolled: הפעם לא הצלחתי לקרוא את הנתונים מ-PostHog (${reason}). האתר עצמו לא מושפע. אנסה שוב בסבב הבא.`;
    if (webhook && !dryRun) {
      await postWebhook(webhook, webhookBody(webhook, text, undefined, { days: every, at: now }), doFetch, waits, token).catch((err) =>
        console.error((err as Error).message),
      );
    }
    return { status: 'failed', message: text };
  }
  const summary = summarize(rows, every, now);
  const text = formatMessage(summary);
  if (dryRun) {
    console.log(text);
    return { status: 'printed', message: text };
  }
  await postWebhook(webhook!, webhookBody(webhook!, text, summary), doFetch, waits, token);
  console.log(`Sent the ${every}-day summary.`);
  return { status: 'sent', message: text };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  run(process.env).then(
    (r) => {
      if (r.status === 'failed') process.exitCode = 1;
    },
    (e) => {
      console.error((e as Error).message);
      process.exitCode = 1;
    },
  );
}
