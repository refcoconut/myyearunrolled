// Analytics must never break the app: whatever the SDK does, the app's calls return normally.
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.doUnmock('../src/telemetry/posthog');
  vi.resetModules();
});

/** The telemetry module as a production build with a key sees it, with the given SDK. */
async function loadWith(createSink: () => unknown) {
  vi.resetModules();
  vi.stubEnv('VITE_POSTHOG_KEY', 'phc_test');
  vi.stubEnv('DEV', false);
  vi.stubGlobal('window', { addEventListener: () => {}, requestIdleCallback: (cb: () => void) => cb() });
  vi.doMock('../src/telemetry/posthog', () => ({ createSink }));
  const t = await import('../src/telemetry');
  expect(t.telemetryConfigured).toBe(true);
  return t;
}

describe('telemetry never breaks the app', () => {
  it('drops errors thrown by the SDK', async () => {
    const boom = vi.fn(() => {
      throw new Error('sdk failure');
    });
    const t = await loadWith(() => ({ track: boom, exception: boom, log: boom, setContext: boom }));
    t.track('queued_before_load'); // waits in the queue until the SDK loads
    t.startTelemetry();
    await vi.dynamicImportSettled();
    expect(boom).toHaveBeenCalledTimes(1); // the queued event was flushed, and its error dropped

    expect(() => t.track('card_shared', { slide: 'summary' }, { beacon: true })).not.toThrow();
    expect(() => t.setContext({ ui_lang: 'he' })).not.toThrow();
    expect(() => t.captureError(new Error('something'), 'test')).not.toThrow();
    expect(() => t.log.error('something failed')).not.toThrow();
    expect(boom).toHaveBeenCalledTimes(5);
  });

  it('carries on when the SDK cannot start', async () => {
    const t = await loadWith(() => {
      throw new Error('init failed');
    });
    t.track('before');
    t.startTelemetry();
    await vi.dynamicImportSettled();
    expect(() => t.track('after')).not.toThrow();
    expect(() => t.captureError(new Error('x'))).not.toThrow();
  });
});
