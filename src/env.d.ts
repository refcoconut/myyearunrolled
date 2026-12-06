/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** PostHog project API key (public, write-only). When unset, telemetry is off. */
  readonly VITE_POSTHOG_KEY?: string;
  /** PostHog ingestion host. Defaults to the EU cloud. */
  readonly VITE_POSTHOG_HOST?: string;
}

/** package.json version plus the short commit, set in vite.config.ts. */
declare const __APP_VERSION__: string;
