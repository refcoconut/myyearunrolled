// Everything that leaves the browser passes through here first. The rule: nothing from
// the archive (posts, names, handles, file names) and nothing that identifies the person
// or their device. Error messages can quote their input (a JSON parse error quotes the
// text it choked on), so they are scrubbed instead of trusted.

const MAX_MESSAGE = 240;
const MAX_FRAMES = 30;

/** Removes anything in an error message that could be archive content or an identifier. */
export function scrubText(input: unknown, max = MAX_MESSAGE): string {
  let s = String(input ?? '');
  s = s
    // Quoted fragments: JSON.parse and friends quote the text they failed on.
    .replace(/"[^"\n]*"|'[^'\n]*'|“[^”\n]*”|‘[^’\n]*’|«[^»\n]*»|`[^`\n]*`/g, '"…"')
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '<email>')
    .replace(/\b(?:https?|blob|file|data):[^\s)'"]+/gi, '<url>')
    .replace(/@\w{2,}/g, '@…')
    // Archive file names carry an account-specific hash, and ids are long numbers.
    .replace(/\b[0-9a-f]{8,}\b/gi, '<id>')
    .replace(/\d{5,}/g, '<n>')
    // Paths on the person's disk or inside the archive.
    .replace(/(?:[A-Za-z]:)?(?:[\\/][^\s\\/:*?"<>|]+){2,}/g, '<path>')
    // Any run of letters from a non-Latin script is most likely quoted content.
    .replace(/[֐-׿؀-ۿЀ-ӿ぀-ヿ一-鿿가-힯]+(?:[\s-]+[֐-׿؀-ۿЀ-ӿ぀-ヿ一-鿿가-힯]+)*/g, '…')
    .replace(/\s+/g, ' ')
    .trim();
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

/** Keeps only stack frame lines, with URLs reduced to their file name on our own origin. */
export function scrubStack(stack: string | undefined, origin = typeof location !== 'undefined' ? location.origin : ''): string | undefined {
  if (!stack) return undefined;
  const frames = stack
    .split('\n')
    .filter((l) => /^\s*at\s|@.*:\d+:\d+\s*$/.test(l))
    .slice(0, MAX_FRAMES)
    .map((l) =>
      l.replace(/\b(?:https?|blob):[^\s)]+/g, (url) => {
        try {
          const u = new URL(url.replace(/^blob:/, ''));
          if (origin && u.origin !== origin) return '<external>';
          // Keep the path with its :line:col, drop the query and hash.
          return `${u.origin}${u.pathname}`;
        } catch {
          return '<url>';
        }
      }),
    );
  return frames.length ? frames.join('\n') : undefined;
}

/** A copy of the error that is safe to send: same type, scrubbed message, frames only. */
export function sanitizeError(err: unknown): Error {
  const src = err instanceof Error ? err : null;
  const name = src?.name && /^[A-Za-z]{1,40}$/.test(src.name) ? src.name : 'Error';
  const message = scrubText(src ? src.message : typeof err === 'string' ? err : 'Non-error thrown');
  const out = new Error(message);
  out.name = name;
  const frames = scrubStack(src?.stack);
  out.stack = frames ? `${name}: ${message}\n${frames}` : `${name}: ${message}`;
  return out;
}

// Properties the SDK adds on its own that could identify a person or their device, or
// that repeat the page address with its query. Removed from every event.
const DROP = new Set([
  '$ip',
  '$referrer',
  '$initial_referrer',
  '$initial_referring_domain',
  '$initial_current_url',
  '$initial_pathname',
  '$initial_host',
  '$session_entry_url',
  '$session_entry_referrer',
  '$session_entry_referring_domain',
  '$session_entry_pathname',
  '$session_entry_host',
  '$screen_height',
  '$screen_width',
  '$viewport_height',
  '$viewport_width',
  '$timezone',
  '$timezone_offset',
  '$raw_user_agent',
  '$user_agent',
  '$device_id',
  '$set',
  '$set_once',
  '$anon_distinct_id',
  '$el_text',
  '$elements',
  '$elements_chain',
]);
const CLICK_IDS = /^(gclid|gbraid|wbraid|fbclid|msclkid|dclid|twclid|ttclid|li_fat_id|igshid|mc_eid|yclid|epik|rdt_cid|sccid|irclid|_kx)$/i;

/** Reduces a URL to origin and path. */
export function bareUrl(url: unknown): string | undefined {
  if (typeof url !== 'string') return undefined;
  try {
    const u = new URL(url);
    return `${u.origin}${u.pathname}`;
  } catch {
    return undefined;
  }
}

/** Cleans the properties of an outgoing event in place and returns them. */
export function sanitizeProps(props: Record<string, unknown>): Record<string, unknown> {
  for (const k of Object.keys(props)) {
    if (DROP.has(k) || (k.startsWith('$geoip_') && k !== '$geoip_disable') || CLICK_IDS.test(k) || /^\$initial_/.test(k)) delete props[k];
  }
  if ('$current_url' in props) props.$current_url = bareUrl(props.$current_url);
  if (typeof props.$browser_language === 'string') props.$browser_language = props.$browser_language.split('-')[0].toLowerCase();
  if (typeof props.$referring_domain === 'string' && props.$referring_domain === '$direct') delete props.$referring_domain;
  return props;
}
