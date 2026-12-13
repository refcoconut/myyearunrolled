// A reminder to come back once X has prepared the archive. It goes into the visitor's own
// calendar: a calendar file (.ics) for Apple Calendar, Outlook and the like, or a prefilled
// Google Calendar page. Nothing is sent anywhere else, and no server is involved.

export type Slot = 'morning' | 'noon' | 'evening';
export const SLOTS: Slot[] = ['morning', 'noon', 'evening'];

/** The local hour of each slot. */
export const SLOT_HOURS: Record<Slot, number> = { morning: 9, noon: 13, evening: 20 };

/** X usually needs a day or two, so a reminder comes at least a day later. */
export const MIN_WAIT_MS = 24 * 60 * 60 * 1000;

/** How long the calendar event lasts. */
export const EVENT_MINUTES = 15;

/** Where on X the archive is requested and downloaded. */
export const X_ARCHIVE_URL = 'https://x.com/settings/download_your_data';

/** The first time at the slot's hour, on the visitor's clock, that is at least a day from `now`. */
export function slotTime(slot: Slot, now: Date = new Date()): Date {
  const earliest = new Date(now.getTime() + MIN_WAIT_MS);
  const d = new Date(earliest);
  d.setHours(SLOT_HOURS[slot], 0, 0, 0);
  if (d < earliest) d.setDate(d.getDate() + 1);
  return d;
}

/** The slot that comes first: a day and a few hours from now. */
export function defaultSlot(now: Date = new Date()): Slot {
  return SLOTS.reduce((best, s) => (slotTime(s, now) < slotTime(best, now) ? s : best));
}

/** Whole calendar days between two times, on the visitor's clock: 1 is tomorrow. */
export function daysApart(from: Date, to: Date): number {
  const a = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const b = new Date(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}

/** A local time as the value of <input type="datetime-local">: 2026-12-15T09:00. */
export function toLocalInput(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** The value of <input type="datetime-local">, read on the visitor's clock; null when empty or invalid. */
export function fromLocalInput(value: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  return Number.isNaN(d.getTime()) ? null : d;
}

export interface Reminder {
  start: Date;
  title: string;
  details: string;
  /** The page to come back to. */
  url: string;
}

/** A UTC time in iCalendar and Google Calendar form: 20261215T070000Z. */
export function utcStamp(d: Date): string {
  return d.toISOString().replace(/\.\d{3}Z$/, 'Z').replace(/[-:]/g, '');
}

const end = (r: Reminder) => new Date(r.start.getTime() + EVENT_MINUTES * 60_000);

/** Text for an iCalendar property: backslashes, semicolons, commas and line breaks escaped. */
export function icsText(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** Folds a content line to at most 75 bytes per line (RFC 5545 3.1), never inside a character. */
export function foldLine(line: string): string {
  const enc = new TextEncoder();
  const out: string[] = [];
  let cur = '';
  let bytes = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    // A continuation line starts with a space, which counts toward its 75 bytes.
    if (bytes + n > 75) {
      out.push(cur);
      cur = ' ';
      bytes = 1;
    }
    cur += ch;
    bytes += n;
  }
  out.push(cur);
  return out.join('\r\n');
}

/** A calendar file with one event and an alert when it starts. */
export function icsFile(r: Reminder, now: Date = new Date(), uid: string = randomId()): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Unrolled//Archive reminder//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}@myyearunrolled.com`,
    `DTSTAMP:${utcStamp(now)}`,
    `DTSTART:${utcStamp(r.start)}`,
    `DTEND:${utcStamp(end(r))}`,
    `SUMMARY:${icsText(r.title)}`,
    `DESCRIPTION:${icsText(`${r.details}\n\n${r.url}`)}`,
    `URL:${r.url}`,
    // Shown as free time: a reminder, not a meeting.
    'TRANSP:TRANSPARENT',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${icsText(r.title)}`,
    'TRIGGER:PT0S',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return lines.map(foldLine).join('\r\n') + '\r\n';
}

/** Google Calendar's "new event" page, filled in. Google adds the visitor's usual alert. */
export function googleCalendarUrl(r: Reminder): string {
  const p = new URLSearchParams({
    action: 'TEMPLATE',
    text: r.title,
    dates: `${utcStamp(r.start)}/${utcStamp(end(r))}`,
    details: `${r.details}\n\n${r.url}`,
  });
  return `https://calendar.google.com/calendar/render?${p}`;
}

function randomId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  }
}

/** iPhone and iPad, including iPads that present themselves as a Mac. */
export function isIOS(nav: Pick<Navigator, 'userAgent' | 'maxTouchPoints'> = navigator): boolean {
  return /iPhone|iPad|iPod/.test(nav.userAgent) || (/Macintosh/.test(nav.userAgent) && nav.maxTouchPoints > 1);
}

// Other browsers and apps' built-in browsers on iPhone and iPad: they cannot hand a calendar file made
// on the page to Calendar.
const NOT_SAFARI = /CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|YaBrowser|DuckDuckGo|Ddg\/|GSA\/|FBAN|FBAV|FBIOS|Instagram|Twitter|LinkedInApp|Line\/|Snapchat|TikTok|musical_ly|Pinterest/i;

/** Safari itself on iPhone or iPad. An app's built-in browser has no "Safari/" in its name. */
export function isIOSSafari(nav: Pick<Navigator, 'userAgent' | 'maxTouchPoints'> = navigator): boolean {
  return isIOS(nav) && /Safari\//.test(nav.userAgent) && !NOT_SAFARI.test(nav.userAgent);
}

/** Apple devices, where the calendar file goes to Apple Calendar: it is offered first there. */
export function isApple(nav: Pick<Navigator, 'userAgent' | 'maxTouchPoints'> = navigator): boolean {
  return isIOS(nav) || /Macintosh/.test(nav.userAgent);
}

export const ICS_FILENAME = 'unrolled-reminder.ics';
