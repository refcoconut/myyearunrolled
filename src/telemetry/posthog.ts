// Loaded on demand by ./index.ts, so the SDK is a separate chunk that never delays the page.
// The slim, no-external build: no remote scripts, only the extensions listed here.
import posthog from 'posthog-js/dist/module.slim.no-external';
import { ErrorTrackingExtensions, LogsExtensions } from 'posthog-js/dist/extension-bundles';
import { sanitizeProps } from './sanitize';
import type { Sink, TelemetryProps } from './index';

interface Options {
  key: string;
  host: string;
  /** False when the browser asks not to be tracked: then only errors and logs are sent. */
  usage: boolean;
  context: TelemetryProps;
}

export function createSink({ key, host, usage, context }: Options): Sink {
  // Turn off closes this gate. PostHog's own opt-out is not used: it keeps its flag in
  // localStorage, and the app stores nothing there but its own setting.
  let on = true;
  posthog.init(key, {
    api_host: host,
    // Nothing is written to cookies or storage. The random id lives for one page load.
    persistence: 'memory',
    person_profiles: 'never',
    save_referrer: false,
    mask_personal_data_properties: true,
    // Only what the app sends on purpose, plus one pageview.
    capture_pageview: usage,
    capture_pageleave: false,
    // Each event is sent when it happens, so none is left waiting in a batch when the visitor
    // turns telemetry off. At about a dozen events a visit, batching saves little.
    request_batching: false,
    autocapture: false,
    rageclick: false,
    capture_dead_clicks: false,
    capture_heatmaps: false,
    capture_performance: false,
    capture_exceptions: false,
    disable_session_recording: true,
    disable_surveys: true,
    disable_product_tours: true,
    disable_conversations: true,
    disable_web_experiments: true,
    // No feature-flag or remote-config request, and never load scripts from PostHog.
    advanced_disable_flags: true,
    disable_external_dependency_loading: true,
    logs: { captureConsoleLogs: false, serviceName: 'unrolled', serviceVersion: __APP_VERSION__ },
    before_send: (event) => {
      if (!event || !on) return null;
      sanitizeProps(event.properties);
      delete event.$set;
      delete event.$set_once;
      return event;
    },
    __extensionClasses: { ...ErrorTrackingExtensions, ...LogsExtensions },
  });
  // $geoip_disable: PostHog does not look up a location from the connection's address.
  posthog.register({ ...context, app_version: __APP_VERSION__, $geoip_disable: true });

  return {
    track: (event, props, opts) => posthog.capture(event, props, opts?.beacon ? { send_instantly: true, transport: 'sendBeacon' } : undefined),
    exception: (err, props) => posthog.captureException(err, props),
    log: (level, body, attributes) => {
      if (on) posthog.captureLog({ body, level, attributes: attributes as Record<string, string | number | boolean> });
    },
    setContext: (props) => posthog.register(props),
    stop: () => {
      on = false;
      // Logs wait up to a few seconds to go out together: drop the ones still waiting.
      posthog.logs?.reset?.();
    },
    resume: () => {
      on = true;
    },
  };
}
