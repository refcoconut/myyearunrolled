import { describe, expect, it } from 'vitest';
import { parseTwitterDate, snowflakeTs, zoner, safeTimeZone } from '../src/stats/time';
import { countWords, emojisOf, tokenize, wordCount } from '../src/stats/text';

describe('time', () => {
  it('parses the archive date format as UTC', () => {
    expect(parseTwitterDate('Wed Dec 31 23:30:00 +0000 2025')).toBe(Date.UTC(2025, 11, 31, 23, 30));
  });

  it('decodes snowflake ids to timestamps', () => {
    const ms = Date.UTC(2026, 0, 15, 12);
    const id = ((BigInt(ms) - 1288834974657n) << 22n).toString();
    expect(snowflakeTs(id)).toBe(ms);
  });

  it('treats pre-snowflake ids as unknown', () => {
    expect(snowflakeTs('12345')).toBeNull();
  });

  it('puts New Year’s Eve 23:30 UTC on Jan 1 in Jerusalem', () => {
    const ts = Date.UTC(2025, 11, 31, 23, 30);
    expect(zoner('UTC')(ts)).toMatchObject({ y: 2025, m: 11, d: 31, h: 23 });
    expect(zoner('Asia/Jerusalem')(ts)).toMatchObject({ y: 2026, m: 0, d: 1, h: 1, key: '2026-01-01' });
  });

  it('respects half-hour offsets', () => {
    expect(zoner('Asia/Kolkata')(Date.UTC(2026, 5, 1, 0, 45)).h).toBe(6);
  });

  it('falls back to UTC for unknown zones', () => {
    expect(safeTimeZone('Mars/Olympus')).toBe('UTC');
  });
});

describe('text', () => {
  it('drops URLs, mentions, hashtags, stopwords and laughter', () => {
    expect(tokenize('The podcast episode is out! https://t.co/abc @friend #news חחחחח')).toEqual(['podcast', 'episode']);
  });

  it('keeps Hebrew content words and drops Hebrew stopwords', () => {
    const w = tokenize('אני חושב שזה פודקאסט מעולה על כלכלה');
    expect(w).toContain('פודקאסט');
    expect(w).toContain('כלכלה');
    expect(w).not.toContain('אני');
  });

  it('folds Hebrew prefixes only when the bare word is at least as common', () => {
    const counts = countWords(['הפודקאסט', 'פודקאסט', 'פודקאסט', 'ובפודקאסט']);
    expect(counts.get('פודקאסט')).toBeGreaterThanOrEqual(3);
    expect(counts.has('הפודקאסט')).toBe(false);
  });

  it('does not invent roots for words that just start with a prefix letter', () => {
    const counts = countWords(['בחירות', 'בחירות', 'בחירות', 'חירות']);
    expect(counts.get('בחירות')).toBe(3);
    expect(counts.get('חירות')).toBe(1);
  });

  it('counts emoji with skin tones folded together', () => {
    expect(emojisOf('great 👍🏽 and 👍 and ❤️ ©')).toEqual(['👍', '👍', '❤']);
  });

  it('counts words roughly, ignoring links', () => {
    expect(wordCount('three little words https://example.com/x')).toBe(3);
  });
});
