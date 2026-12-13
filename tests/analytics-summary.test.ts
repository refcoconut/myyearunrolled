import { describe, expect, it, vi } from 'vitest';
import { apiHost, buildQuery, change, formatMessage, isSendDay, parseEvery, run, summarize, webhookBody, webhookHeaders, type Row } from '../scripts/analytics-summary';

const NOW = new Date('2026-12-08T06:17:00Z');
const ROWS: Row[] = [
  { event: '$pageview', detail: '', current: 1200, previous: 1000 },
  { event: 'archive_opened', detail: 'sample', current: 30, previous: 20 },
  { event: 'archive_opened', detail: 'zip', current: 15, previous: 10 },
  { event: 'archive_opened', detail: 'folder', current: 5, previous: 10 },
  { event: 'story_completed', detail: '', current: 25, previous: 20 },
  { event: 'card_shared', detail: 'x', current: 4, previous: 0 },
  { event: 'card_shared', detail: 'download', current: 6, previous: 0 },
  { event: '$exception', detail: '', current: 0, previous: 0 },
];
const ENV = {
  POSTHOG_PERSONAL_API_KEY: 'phx_test',
  POSTHOG_PROJECT_ID: '12345',
  POSTHOG_HOST: 'https://us.i.posthog.com',
  SUMMARY_WEBHOOK_URL: 'https://hooks.example.com/abc',
  SUMMARY_FORCE: '1',
};

/** A fetch that answers PostHog with ROWS and records what the webhook received. */
function fakeFetch(posthog: Array<() => Response> = [() => Response.json({ columns: ['event', 'detail', 'current', 'previous'], results: ROWS.map((r) => [r.event, r.detail, r.current, r.previous]) })]) {
  const sent: Array<{ url: string; body: Record<string, unknown> }> = [];
  const calls: string[] = [];
  let ph = 0;
  const f = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    const u = String(url);
    calls.push(u);
    if (u.includes('posthog.com')) return posthog[Math.min(ph++, posthog.length - 1)]();
    sent.push({ url: u, body: JSON.parse(String(init?.body)) });
    return new Response('ok');
  });
  return { f: f as unknown as typeof fetch, sent, calls };
}

describe('schedule', () => {
  it('sends on every Nth day only', () => {
    const days = Array.from({ length: 20 }, (_, i) => new Date(NOW.getTime() + i * 86_400_000)).filter((d) => isSendDay(d, 5));
    expect(days).toHaveLength(4);
    expect((days[1].getTime() - days[0].getTime()) / 86_400_000).toBe(5);
  });

  it('falls back to every 5 days for a missing or odd setting', () => {
    expect(parseEvery(undefined)).toBe(5);
    expect(parseEvery('10')).toBe(10);
    expect(parseEvery('abc')).toBe(5);
    expect(parseEvery('0')).toBe(5);
  });

  it('reads from the API host, not the ingestion host', () => {
    expect(apiHost({ POSTHOG_HOST: 'https://us.i.posthog.com/' })).toBe('https://us.posthog.com');
    expect(apiHost({ POSTHOG_HOST: 'https://eu.i.posthog.com' })).toBe('https://eu.posthog.com');
    expect(apiHost({ POSTHOG_API_HOST: 'https://ph.example.com/' })).toBe('https://ph.example.com');
  });
});

describe('summary', () => {
  it('compares the period with the one before it', () => {
    const q = buildQuery(5);
    expect(q).toContain('INTERVAL 5 DAY');
    expect(q).toContain('INTERVAL 10 DAY');
    expect(() => buildQuery(1.5)).toThrow();
  });

  it('adds up the counts and splits real archives from the sample', () => {
    const s = summarize(ROWS, 5, NOW);
    expect(s.visits).toEqual({ current: 1200, previous: 1000 });
    expect(s.opened).toEqual({ current: 50, previous: 40 });
    expect(s.openedReal).toEqual({ current: 20, previous: 20 });
    expect(s.cardsShared).toEqual({ current: 10, previous: 0 });
    expect(s.siteShared).toEqual({ current: 0, previous: 0 });
  });

  it('describes the change', () => {
    expect(change({ current: 120, previous: 100 })).toBe('+20%');
    expect(change({ current: 80, previous: 100 })).toBe('-20%');
    expect(change({ current: 5, previous: 0 })).toBe('חדש');
    expect(change({ current: 0, previous: 0 })).toBe('ללא שינוי');
  });

  it('writes a readable Hebrew message', () => {
    const text = formatMessage(summarize(ROWS, 5, NOW));
    expect(text).toContain('סיכום Unrolled · 5 הימים האחרונים (3.12–8.12)');
    expect(text).toContain('ביקורים: 1,200 (קודם: 1,000, +20%)');
    expect(text).toContain('ארכיון אמיתי: 20 · ארכיון לדוגמה: 30');
    expect(text).toContain('50% מהפתיחות');
  });

  it('formats the request for each kind of webhook', () => {
    const s = summarize(ROWS, 5, NOW);
    expect(webhookBody('https://hooks.slack.com/services/x', 'hi', s)).toEqual({ text: 'hi' });
    expect(webhookBody('https://discord.com/api/webhooks/1/x', 'hi', s)).toEqual({ content: 'hi' });
    expect(webhookBody('https://api.telegram.org/bot1:x/sendMessage?chat_id=5', 'hi', s)).toMatchObject({ text: 'hi' });
    const generic = webhookBody('https://hook.eu1.make.com/x', 'hi', s);
    expect(generic).toMatchObject({ status: 'ok', text: 'hi', days: 5, visits: { current: 1200, previous: 1000 }, from: '2026-12-03T06:17:00.000Z' });
    expect(webhookBody('https://n8n.example.com/webhook/x', 'oops', undefined, { days: 5, at: NOW })).toEqual({
      status: 'failed',
      text: 'oops',
      days: 5,
      to: '2026-12-08T06:17:00.000Z',
    });
  });

  it('sends the token only to an address of your own', () => {
    const own = webhookHeaders('https://me.app.n8n.cloud/webhook/abc', ' tok123 ');
    expect(own).toEqual({ 'Content-Type': 'application/json', Authorization: 'Bearer tok123' });
    expect(webhookHeaders('https://me.app.n8n.cloud/webhook/abc')).toEqual({ 'Content-Type': 'application/json' });
    expect(webhookHeaders('https://me.app.n8n.cloud/webhook/abc', '  ')).not.toHaveProperty('Authorization');
    for (const url of ['https://hooks.slack.com/services/x', 'https://discord.com/api/webhooks/1/x', 'https://api.telegram.org/bot1:x/sendMessage?chat_id=5']) {
      expect(webhookHeaders(url, 'tok123')).not.toHaveProperty('Authorization');
    }
  });
});

describe('run', () => {
  it('does nothing until it is set up', async () => {
    const { f, calls } = fakeFetch();
    expect((await run({ SUMMARY_FORCE: '1' }, NOW, f)).status).toBe('not-configured');
    expect(calls).toHaveLength(0);
  });

  it('waits for a sending day unless told to send now', async () => {
    const { f, calls } = fakeFetch();
    const notToday = new Date('2026-12-09T06:17:00Z');
    expect(isSendDay(notToday, 5)).toBe(false);
    expect((await run({ ...ENV, SUMMARY_FORCE: undefined }, notToday, f)).status).toBe('not-today');
    expect(calls).toHaveLength(0);
  });

  it('queries PostHog with the key and posts the summary', async () => {
    const { f, sent, calls } = fakeFetch();
    const r = await run(ENV, NOW, f);
    expect(r.status).toBe('sent');
    expect(calls[0]).toBe('https://us.posthog.com/api/projects/12345/query/');
    const init = (f as unknown as ReturnType<typeof vi.fn>).mock.calls[0][1] as RequestInit;
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer phx_test');
    expect(JSON.parse(String(init.body)).query.kind).toBe('HogQLQuery');
    expect(sent).toHaveLength(1);
    expect(sent[0].body.text).toContain('ביקורים: 1,200');
    expect(sent[0].body.status).toBe('ok');
  });

  it('posts with the token when one is set, and without it otherwise', async () => {
    const withToken = fakeFetch();
    await run({ ...ENV, SUMMARY_WEBHOOK_TOKEN: 'tok123' }, NOW, withToken.f);
    const calls = (withToken.f as unknown as ReturnType<typeof vi.fn>).mock.calls;
    const hook = calls.find(([u]) => String(u) === ENV.SUMMARY_WEBHOOK_URL)!;
    expect((hook[1] as RequestInit).headers).toMatchObject({ Authorization: 'Bearer tok123' });
    const ph = calls.find(([u]) => String(u).includes('posthog.com'))!;
    expect((ph[1] as RequestInit).headers).toMatchObject({ Authorization: 'Bearer phx_test' });

    const without = fakeFetch();
    await run(ENV, NOW, without.f);
    const plain = (without.f as unknown as ReturnType<typeof vi.fn>).mock.calls.find(([u]) => String(u) === ENV.SUMMARY_WEBHOOK_URL)!;
    expect((plain[1] as RequestInit).headers).not.toHaveProperty('Authorization');
  });

  it('retries when PostHog is busy, then carries on', async () => {
    const { f, sent } = fakeFetch([() => new Response('busy', { status: 429 }), () => new Response('down', { status: 503 }), () => Response.json({ results: [['$pageview', '', 3, 1]] })]);
    const r = await run(ENV, NOW, f, [0, 0, 0]);
    expect(r.status).toBe('sent');
    expect(sent[0].body.text).toContain('ביקורים: 3');
  });

  it('tells the webhook when PostHog stays unavailable, and reports a failed run', async () => {
    const { f, sent } = fakeFetch([() => new Response('busy', { status: 429 })]);
    const r = await run(ENV, NOW, f, [0, 0]);
    expect(r.status).toBe('failed');
    expect(sent).toHaveLength(1);
    expect(String(sent[0].body.text)).toContain('האתר עצמו לא מושפע');
    expect(String(sent[0].body.text)).toContain('HTTP 429');
    expect(sent[0].body).toMatchObject({ status: 'failed', days: 5, to: '2026-12-08T06:17:00.000Z' });
  });

  it('fails the run when the webhook refuses the token, without retrying', async () => {
    const { f } = fakeFetch();
    const refusing = vi.fn(async (url: string | URL | Request, init?: RequestInit) =>
      String(url).includes('posthog.com') ? f(url, init) : new Response('Authorization data is wrong!', { status: 403 }),
    );
    await expect(run({ ...ENV, SUMMARY_WEBHOOK_TOKEN: 'wrong' }, NOW, refusing as unknown as typeof fetch, [0, 0, 0])).rejects.toThrow('Webhook: HTTP 403');
    expect(refusing.mock.calls.filter(([u]) => !String(u).includes('posthog.com'))).toHaveLength(1);
  });

  it('does not retry a wrong key', async () => {
    const { f, calls } = fakeFetch([() => new Response('{"detail":"bad key"}', { status: 401 })]);
    const r = await run(ENV, NOW, f, [0, 0, 0]);
    expect(r.status).toBe('failed');
    expect(calls.filter((u) => u.includes('posthog.com'))).toHaveLength(1);
  });

  it('prints instead of posting in a dry run', async () => {
    const { f, sent } = fakeFetch();
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const r = await run({ ...ENV, SUMMARY_WEBHOOK_URL: undefined, SUMMARY_DRY_RUN: '1' }, NOW, f);
    log.mockRestore();
    expect(r.status).toBe('printed');
    expect(sent).toHaveLength(0);
  });
});
