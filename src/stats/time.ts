const MONTHS: Record<string, number> = {
  Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11,
};

const TWITTER_EPOCH = 1288834974657n;
const SNOWFLAKE_START = Number(TWITTER_EPOCH) + 60_000;

export function parseTwitterDate(s: string | undefined): number | null {
  if (!s) return null;
  const p = s.trim().split(/\s+/);
  if (p.length === 6) {
    const [, mon, day, time, off, year] = p;
    const m = MONTHS[mon];
    const [hh, mm, ss] = time.split(':').map(Number);
    if (m !== undefined && !Number.isNaN(hh)) {
      const sign = off.startsWith('-') ? -1 : 1;
      const oh = Number(off.slice(1, 3));
      const om = Number(off.slice(3, 5));
      return Date.UTC(Number(year), m, Number(day), hh, mm, ss) - sign * (oh * 60 + om) * 60000;
    }
  }
  const t = Date.parse(s);
  return Number.isNaN(t) ? null : t;
}

export function snowflakeTs(id: string | undefined): number | null {
  if (!id || !/^\d+$/.test(id)) return null;
  try {
    const ts = Number((BigInt(id) >> 22n) + TWITTER_EPOCH);
    return ts >= SNOWFLAKE_START && ts < Date.UTC(2100, 0, 1) ? ts : null;
  } catch {
    return null;
  }
}

export function safeTimeZone(tz: string | undefined): string {
  if (!tz) return 'UTC';
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return tz;
  } catch {
    return 'UTC';
  }
}

export function browserTimeZone(): string {
  try {
    return safeTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
  } catch {
    return 'UTC';
  }
}

export interface ZonedParts {
  y: number;
  m: number;
  d: number;
  h: number;
  wd: number;
  key: string;
}

const WD: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

const zoners = new Map<string, (ts: number) => ZonedParts>();

export function zoner(tz: string): (ts: number) => ZonedParts {
  let z = zoners.get(tz);
  if (!z) zoners.set(tz, (z = makeZoner(tz)));
  return z;
}

function makeZoner(tz: string): (ts: number) => ZonedParts {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: safeTimeZone(tz),
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    weekday: 'short',
    hourCycle: 'h23',
  });
  const cache = new Map<number, ZonedParts>();
  return (ts: number) => {
    const bucket = Math.floor(ts / 900000);
    let hit = cache.get(bucket);
    if (hit) return hit;
    const parts: Record<string, string> = {};
    for (const p of fmt.formatToParts(new Date(bucket * 900000))) parts[p.type] = p.value;
    const y = Number(parts.year);
    const m = Number(parts.month) - 1;
    const d = Number(parts.day);
    const h = Number(parts.hour) % 24;
    hit = { y, m, d, h, wd: WD[parts.weekday] ?? 0, key: dayKey(y, m, d) };
    cache.set(bucket, hit);
    return hit;
  };
}

export function dayKey(y: number, m: number, d: number): string {
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function dayOfYear(y: number, m: number, d: number): number {
  return Math.round((Date.UTC(y, m, d) - Date.UTC(y, 0, 1)) / 864e5);
}

export function daysInYear(y: number): number {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 ? 366 : 365;
}

export function keyFromDoy(y: number, doy: number): string {
  const dt = new Date(Date.UTC(y, 0, 1) + doy * 864e5);
  return dayKey(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate());
}

export function dayNumber(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 864e5);
}

export function keyFromDayNumber(n: number): string {
  const dt = new Date(n * 864e5);
  return dayKey(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate());
}
