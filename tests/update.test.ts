import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isStaleBuildError, reloadForUpdate, takeUpdateNotice } from '../src/update';

describe('stale build after a deploy', () => {
  let store: Map<string, string>;
  let reload: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    store = new Map();
    reload = vi.fn();
    vi.stubGlobal('sessionStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    });
    vi.stubGlobal('location', { reload });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('recognizes a missing part of the site in each browser', () => {
    expect(isStaleBuildError(new TypeError('Failed to fetch dynamically imported module: https://myyearunrolled.com/assets/zip.js-C_RjkMzu.js'))).toBe(true);
    expect(isStaleBuildError(new TypeError('error loading dynamically imported module: https://x/assets/viewer-1.js'))).toBe(true);
    expect(isStaleBuildError(new TypeError('Importing a module script failed.'))).toBe(true);
    expect(isStaleBuildError(new Error('NO_TWEETS'))).toBe(false);
    expect(isStaleBuildError(new Error('Missing file: data/tweets.js'))).toBe(false);
    expect(isStaleBuildError(undefined)).toBe(false);
  });

  it('reloads once, then leaves a notice for after the reload', () => {
    expect(reloadForUpdate()).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(takeUpdateNotice()).toBe(true);
    expect(takeUpdateNotice()).toBe(false);
  });

  it('does not reload again within a minute, so a real outage never loops', () => {
    vi.useFakeTimers({ now: new Date('2026-12-13T15:00:00Z') });
    expect(reloadForUpdate()).toBe(true);
    vi.advanceTimersByTime(30_000);
    expect(reloadForUpdate()).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(31_000);
    expect(reloadForUpdate()).toBe(true);
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it('does nothing when session storage is blocked', () => {
    vi.stubGlobal('sessionStorage', {
      getItem: () => {
        throw new Error('blocked');
      },
    });
    expect(reloadForUpdate()).toBe(false);
    expect(reload).not.toHaveBeenCalled();
    expect(takeUpdateNotice()).toBe(false);
  });
});
