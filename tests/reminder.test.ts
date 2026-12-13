import { describe, expect, it } from 'vitest';
import {
  MIN_WAIT_MS,
  SLOTS,
  X_ARCHIVE_URL,
  daysApart,
  defaultSlot,
  foldLine,
  fromLocalInput,
  googleCalendarUrl,
  icsFile,
  icsText,
  isApple,
  isIOS,
  isIOSSafari,
  slotTime,
  toLocalInput,
  utcStamp,
  type Reminder,
} from '../src/remind/reminder';
import { COPY } from '../src/i18n';

// Local times: the reminder follows the visitor's own clock, whatever the machine's zone.
const at = (y: number, mo: number, d: number, h: number, mi = 0) => new Date(y, mo - 1, d, h, mi);

describe('reminder times', () => {
  it('each slot is the first one at least a day away, on the local clock', () => {
    const now = at(2026, 12, 14, 10, 30); // Monday 10:30
    expect(slotTime('morning', now)).toEqual(at(2026, 12, 16, 9)); // tomorrow 09:00 is under a day
    expect(slotTime('noon', now)).toEqual(at(2026, 12, 15, 13));
    expect(slotTime('evening', now)).toEqual(at(2026, 12, 15, 20));
    for (const s of SLOTS) expect(slotTime(s, now).getTime() - now.getTime()).toBeGreaterThanOrEqual(MIN_WAIT_MS);
  });

  it('a slot exactly a day away is kept', () => {
    expect(slotTime('morning', at(2026, 12, 14, 9))).toEqual(at(2026, 12, 15, 9));
  });

  it('the default is the soonest slot: a day and a few hours', () => {
    const cases: [Date, string][] = [
      [at(2026, 12, 14, 10, 30), 'noon'],
      [at(2026, 12, 14, 14, 0), 'evening'],
      [at(2026, 12, 14, 21, 0), 'morning'],
      [at(2026, 12, 14, 8, 0), 'morning'],
    ];
    for (const [now, slot] of cases) {
      expect(defaultSlot(now)).toBe(slot);
      const wait = slotTime(defaultSlot(now), now).getTime() - now.getTime();
      expect(wait).toBeGreaterThanOrEqual(MIN_WAIT_MS);
      expect(wait).toBeLessThanOrEqual(MIN_WAIT_MS + 13 * 3_600_000);
    }
  });

  it('counts calendar days, not 24-hour spans', () => {
    expect(daysApart(at(2026, 12, 14, 23, 50), at(2026, 12, 15, 0, 10))).toBe(1);
    expect(daysApart(at(2026, 12, 14, 1), at(2026, 12, 16, 23))).toBe(2);
    expect(daysApart(at(2026, 12, 31, 12), at(2027, 1, 1, 9))).toBe(1);
  });

  it('reads and writes the date-time input on the local clock', () => {
    const d = at(2026, 3, 5, 7, 4);
    expect(toLocalInput(d)).toBe('2026-03-05T07:04');
    expect(fromLocalInput('2026-03-05T07:04')).toEqual(d);
    expect(fromLocalInput('')).toBeNull();
    expect(fromLocalInput('tomorrow')).toBeNull();
  });
});

const reminder: Reminder = {
  start: new Date('2026-12-15T18:00:00Z'),
  title: 'Your X archive should be ready',
  details: 'Download it, then open it; see you soon.\n\nDownload your archive: https://x.com/settings/download_your_data',
  url: 'https://myyearunrolled.com/',
};

describe('calendar file', () => {
  const file = icsFile(reminder, new Date('2026-12-13T08:00:00Z'), 'abc');
  const lines = file.split('\r\n');

  it('is one event with an alert when it starts, in UTC', () => {
    expect(file.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n')).toBe(true);
    expect(file.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(lines).toContain('UID:abc@myyearunrolled.com');
    expect(lines).toContain('DTSTAMP:20261213T080000Z');
    expect(lines).toContain('DTSTART:20261215T180000Z');
    expect(lines).toContain('DTEND:20261215T181500Z');
    expect(lines).toContain('SUMMARY:Your X archive should be ready');
    expect(lines).toContain('URL:https://myyearunrolled.com/');
    expect(file).toMatch(/BEGIN:VALARM\r\nACTION:DISPLAY\r\nDESCRIPTION:Your X archive should be ready\r\nTRIGGER:PT0S\r\nEND:VALARM/);
    expect(file.match(/BEGIN:VEVENT/g)).toHaveLength(1);
  });

  it('escapes text and keeps the links in the description', () => {
    const unfolded = file.replace(/\r\n /g, '');
    expect(unfolded).toContain('DESCRIPTION:Download it\\, then open it\\; see you soon.\\n\\nDownload your archive: https://x.com/settings/download_your_data\\n\\nhttps://myyearunrolled.com/');
    expect(icsText('a\\b;c,d\ne')).toBe('a\\\\b\\;c\\,d\\ne');
  });

  it('folds long lines at 75 bytes without splitting a Hebrew letter', () => {
    const he = COPY.he.remind.event;
    const f = icsFile({ ...reminder, title: he.title, details: he.details, url: 'https://myyearunrolled.com/he/' }, new Date(0), 'x');
    const enc = new TextEncoder();
    for (const line of f.split('\r\n')) expect(enc.encode(line).length).toBeLessThanOrEqual(75);
    const unfolded = f.replace(/\r\n /g, '');
    expect(unfolded).toContain(`SUMMARY:${he.title}`);
    expect(unfolded).toContain(X_ARCHIVE_URL);
    expect(unfolded).not.toContain('�');
    expect(foldLine('short')).toBe('short');
  });

  it('every line of the copy goes into the file in both languages', () => {
    for (const lang of ['en', 'he'] as const) {
      const ev = COPY[lang].remind.event;
      expect(ev.details).toContain(X_ARCHIVE_URL);
      const f = icsFile({ ...reminder, title: ev.title, details: ev.details }).replace(/\r\n /g, '');
      expect(f).toContain(icsText(ev.details));
    }
  });
});

describe('Google Calendar link', () => {
  it('fills in the title, the time in UTC and the details', () => {
    const u = new URL(googleCalendarUrl(reminder));
    expect(u.origin + u.pathname).toBe('https://calendar.google.com/calendar/render');
    expect(u.searchParams.get('action')).toBe('TEMPLATE');
    expect(u.searchParams.get('text')).toBe(reminder.title);
    expect(u.searchParams.get('dates')).toBe('20261215T180000Z/20261215T181500Z');
    expect(u.searchParams.get('details')).toBe(`${reminder.details}\n\nhttps://myyearunrolled.com/`);
  });

  it('writes UTC stamps without milliseconds', () => {
    expect(utcStamp(new Date('2026-01-02T03:04:05.678Z'))).toBe('20260102T030405Z');
  });
});

describe('devices', () => {
  const nav = (userAgent: string, maxTouchPoints = 0) => ({ userAgent, maxTouchPoints });
  it('knows iPhones, iPads and Macs', () => {
    expect(isIOS(nav('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X)'))).toBe(true);
    expect(isIOS(nav('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5))).toBe(true); // iPad as a Mac
    expect(isIOS(nav('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)'))).toBe(false);
    expect(isApple(nav('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)'))).toBe(true);
    expect(isApple(nav('Mozilla/5.0 (Linux; Android 15; Pixel 9)', 5))).toBe(false);
    expect(isApple(nav('Mozilla/5.0 (Windows NT 10.0; Win64; x64)'))).toBe(false);
  });

  it('tells Safari on iPhone apart from other browsers and in-app browsers there', () => {
    const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
    expect(isIOSSafari(nav(`${iphone} Version/18.1 Mobile/15E148 Safari/604.1`))).toBe(true);
    expect(isIOSSafari(nav('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15', 5))).toBe(true); // iPad
    expect(isIOSSafari(nav(`${iphone} CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1`))).toBe(false); // Chrome
    expect(isIOSSafari(nav(`${iphone} FxiOS/133.0 Mobile/15E148 Safari/605.1.15`))).toBe(false); // Firefox
    expect(isIOSSafari(nav(`${iphone} Mobile/15E148 Instagram 357.0.0.25.101`))).toBe(false);
    expect(isIOSSafari(nav(`${iphone} Mobile/15E148`))).toBe(false); // an app's built-in browser
    expect(isIOSSafari(nav('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15'))).toBe(false); // a Mac
  });
});
