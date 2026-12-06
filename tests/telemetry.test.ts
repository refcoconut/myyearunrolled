import { describe, expect, it } from 'vitest';
import { bareUrl, sanitizeError, sanitizeProps, scrubStack, scrubText } from '../src/telemetry/sanitize';

describe('scrubText', () => {
  it('removes quoted input, handles, ids, emails, links and paths', () => {
    const out = scrubText(
      'Unexpected token \'x\', "my private tweet" is not valid JSON @friend_1 1600000000000000000 a@b.co https://t.co/abc /Users/me/Downloads/twitter-2026-12-01-0a1b2c3d4e5f.zip',
    );
    expect(out).not.toMatch(/private|friend|1600000|a@b\.co|t\.co|Users|0a1b2c3d4e5f/);
    expect(out).toContain('Unexpected token');
  });

  it('removes text in other scripts, which can only come from content', () => {
    expect(scrubText('Bad word שלום עולם here')).toBe('Bad word … here');
  });

  it('caps the length', () => {
    expect(scrubText('x'.repeat(1000)).length).toBeLessThanOrEqual(240);
  });
});

describe('scrubStack', () => {
  it('keeps frames only, on our own origin, without query strings', () => {
    const stack = [
      'Error: secret "message"',
      '    at parse (https://site.test/assets/index-abc.js:1:200)',
      '    at https://other.example/lib.js?token=1:5:6',
      'some note line',
    ].join('\n');
    const out = scrubStack(stack, 'https://site.test')!;
    expect(out.split('\n')).toEqual(['    at parse (https://site.test/assets/index-abc.js:1:200)', '    at <external>']);
  });
});

describe('sanitizeError', () => {
  it('keeps the type, scrubs the message in the stack too', () => {
    const e = new SyntaxError('Unexpected token in "my tweet text"');
    const clean = sanitizeError(e);
    expect(clean.name).toBe('SyntaxError');
    expect(clean.message).not.toContain('my tweet text');
    expect(clean.stack).not.toContain('my tweet text');
  });

  it('handles values that are not errors', () => {
    expect(sanitizeError('plain "secret"').message).not.toContain('secret');
    expect(sanitizeError(undefined).message).toBeTruthy();
  });
});

describe('sanitizeProps', () => {
  it('drops identifying properties and reduces URLs', () => {
    const p = sanitizeProps({
      $ip: '1.2.3.4',
      $screen_width: 1000,
      $timezone: 'Asia/Jerusalem',
      $referrer: 'https://x.com/someone/status/1',
      $set: { a: 1 },
      $initial_referrer: 'x',
      $geoip_city_name: 'Tel Aviv',
      $geoip_disable: true,
      fbclid: 'abc',
      $current_url: 'https://site.test/app/?year=2021#x',
      $browser_language: 'he-IL',
      $referring_domain: 'x.com',
      slide: 'persona',
    });
    expect(p).toEqual({
      $geoip_disable: true,
      $current_url: 'https://site.test/app/',
      $browser_language: 'he',
      $referring_domain: 'x.com',
      slide: 'persona',
    });
  });

  it('bareUrl ignores what is not a URL', () => {
    expect(bareUrl('nope')).toBeUndefined();
    expect(bareUrl(3)).toBeUndefined();
  });
});
