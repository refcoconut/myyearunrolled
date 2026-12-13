// Anonymous usage counts, error reports and a small logger.
//
// Privacy rules (see README, "Telemetry"):
// - Off unless a PostHog project key was set at build time, and always off in dev.
// - Nothing from the archive is ever sent: events carry only app state we choose
//   (which button, which slide id), and error text goes through scrubText first.
// - No cookies or storage: the SDK keeps a random id in memory for one page load.
// - The person can turn it off on the landing page. A browser that sends
//   Do Not Track or Global Privacy Control gets error reports only, no usage events.
// - The PostHog SDK is loaded lazily, after the page is up, in its own chunk.
// - The app never waits for analytics and never sees its answers: calls return at once, the SDK
//   sends in the background, and anything that goes wrong in it (PostHog busy, down, blocked,
//   or a bug in the SDK) is dropped here. At worst some counts are missing; the app carries on.

import { sanitizeError, scrubText } from './sanitize';

export type TelemetryProps = Record<string, string | number | boolean | null | undefined>;
type Level = 'debug' | 'info' | 'warn' | 'error';

export interface TrackOptions {
  /**
   * Send now, as a beacon. For events that happen just before the page may go to the
   * background (the iOS share sheet, a download): the browser delivers a beacon even then,
   * and never resends it, so the event is counted once. A normal request cut off there is
   * retried later and arrives twice.
   */
  beacon?: boolean;
}

export interface Sink {
  track(event: string, props: TelemetryProps, opts?: TrackOptions): void;
  exception(err: Error, props: TelemetryProps): void;
  log(level: 'warn' | 'error', body: string, attrs: TelemetryProps): void;
  setContext(props: TelemetryProps): void;
  /** Stops all sending, at once (Turn off). */
  stop?(): void;
  /** Sends again after stop (Turn on). */
  resume?(): void;
}

// import.meta.env exists under Vite and Vitest; the Node stats script (npm run stats) has none.
const ENV: Partial<ImportMetaEnv> = import.meta.env ?? {};
const KEY = ENV.VITE_POSTHOG_KEY;
export const TELEMETRY_HOST = ENV.VITE_POSTHOG_HOST || 'https://eu.i.posthog.com';
const PREF_KEY = 'unrolled.telemetry';

/** True when this build reports to PostHog at all. */
export const telemetryConfigured = !!KEY && !ENV.DEV;

export function browserAsksNoTracking(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const n = navigator as Navigator & { globalPrivacyControl?: boolean };
  return n.globalPrivacyControl === true || n.doNotTrack === '1' || (window as unknown as { doNotTrack?: string }).doNotTrack === '1';
}

function readOptOut(): boolean {
  if (typeof localStorage === 'undefined') return false;
  try {
    return localStorage.getItem(PREF_KEY) === 'off';
  } catch {
    return false;
  }
}

const state = { optedOut: readOptOut(), noTracking: browserAsksNoTracking() };
const canErrors = () => telemetryConfigured && !state.optedOut;
const canUsage = () => canErrors() && !state.noTracking;

export type TelemetryMode = 'none' | 'off' | 'errors' | 'on';
/** What the landing page should say: not built in, turned off, errors only (DNT/GPC), or on. */
export function telemetryMode(): TelemetryMode {
  if (!telemetryConfigured) return 'none';
  if (state.optedOut) return 'off';
  return state.noTracking ? 'errors' : 'on';
}

export function setTelemetryOptOut(off: boolean) {
  try {
    if (off) localStorage.setItem(PREF_KEY, 'off');
    else localStorage.removeItem(PREF_KEY);
  } catch {
  }
  state.optedOut = off;
  if (off) {
    // Nothing recorded before this goes out afterwards: what waits for the SDK is dropped, and
    // the SDK itself stops.
    queue.length = 0;
    const s = sink;
    if (s?.stop) safely(() => s.stop!());
  } else {
    const s = sink;
    if (s?.resume) safely(() => s.resume!());
    startTelemetry();
  }
}

let sink: Sink | null = null;
let started = false;
const queue: Array<(s: Sink) => void> = [];
const context: TelemetryProps = {};

/** Runs an analytics call, and drops any error it throws: analytics must never break the app. */
function safely(fn: () => void) {
  try {
    fn();
  } catch {
    // Nothing to do: the event is lost, the app is not.
  }
}

function send(fn: (s: Sink) => void) {
  if (sink) {
    const s = sink;
    safely(() => fn(s));
  } else if (queue.length < 60) queue.push(fn);
}

/** Properties added to every event from now on, such as the UI language. */
export function setContext(props: TelemetryProps) {
  Object.assign(context, props);
  if (sink) {
    const s = sink;
    safely(() => s.setContext(props));
  }
}

/** A usage event. Names are snake_case; props must never hold archive content. */
export function track(event: string, props: TelemetryProps = {}, opts?: TrackOptions) {
  if (ENV.DEV && new URLSearchParams(location.search).has('telemetry-debug')) console.info('[track]', event, props);
  if (!canUsage()) return;
  send((s) => s.track(event, props, opts));
}

// The last few log lines, sent along with an error report to show what led up to it.
const crumbs: string[] = [];
const seenErrors = new Set<string>();
let errorsSent = 0;
let logsSent = 0;

/** Reports an error. The message is scrubbed and only the stack frames are kept. */
export function captureError(err: unknown, where?: string) {
  if (ENV.DEV) console.error(`[unrolled${where ? `:${where}` : ''}]`, err);
  if (!canErrors()) return;
  safely(() => {
    const clean = sanitizeError(err);
    const signature = `${clean.name}|${clean.message}|${clean.stack?.split('\n')[1] ?? ''}`;
    if (seenErrors.has(signature) || errorsSent >= 15) return;
    seenErrors.add(signature);
    errorsSent++;
    const props: TelemetryProps = { where: where ?? 'unknown', breadcrumbs: crumbs.join('\n') || undefined };
    send((s) => s.exception(clean, props));
  });
}

function safeAttrs(attrs?: TelemetryProps): TelemetryProps {
  const out: TelemetryProps = {};
  for (const [k, v] of Object.entries(attrs ?? {})) out[k] = typeof v === 'string' ? scrubText(v, 120) : v;
  return out;
}

function write(level: Level, message: string, attrs?: TelemetryProps) {
  const body = scrubText(message);
  crumbs.push(`${new Date().toISOString().slice(11, 19)} ${level} ${body}`);
  if (crumbs.length > 15) crumbs.shift();
  if (ENV.DEV) console[level === 'debug' ? 'log' : level](`[unrolled] ${message}`, attrs ?? '');
  if ((level === 'warn' || level === 'error') && canErrors() && logsSent < 25) {
    logsSent++;
    const a = safeAttrs(attrs);
    send((s) => s.log(level, body, a));
  }
}

/**
 * The app's logger. debug and info stay in the browser (they become breadcrumbs for
 * the next error report); warn and error are also sent to PostHog Logs.
 */
export const log = {
  debug: (message: string, attrs?: TelemetryProps) => write('debug', message, attrs),
  info: (message: string, attrs?: TelemetryProps) => write('info', message, attrs),
  warn: (message: string, attrs?: TelemetryProps) => write('warn', message, attrs),
  error: (message: string, attrs?: TelemetryProps) => write('error', message, attrs),
};

/** Installs the global error handlers and loads the SDK once the page is idle. */
export function startTelemetry() {
  if (started || !canErrors()) return;
  started = true;
  window.addEventListener('error', (e) => captureError(e.error ?? e.message, 'window'));
  window.addEventListener('unhandledrejection', (e) => captureError(e.reason, 'promise'));
  const load = () =>
    import('./posthog')
      .then((m) => {
        const s = m.createSink({ key: KEY!, host: TELEMETRY_HOST, usage: canUsage(), context: { ...context } });
        sink = s;
        for (const fn of queue.splice(0)) safely(() => fn(s));
      })
      .catch(() => {
        queue.length = 0;
      });
  const idle = (window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => void }).requestIdleCallback;
  if (idle) idle(load, { timeout: 4000 });
  else setTimeout(load, 1500);
}
