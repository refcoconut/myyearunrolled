import { Component, type ReactNode } from 'react';
import { COPY, detectLang } from '../i18n';
import { captureError } from '../telemetry';
import { PALETTES } from './theme';

/** Last line of defense: report the crash and offer a reload instead of a blank page. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    captureError(error, 'render');
  }

  render() {
    if (!this.state.failed) return this.props.children;
    const lang = detectLang();
    const t = COPY[lang].crash;
    const pal = PALETTES.grape;
    return (
      <div dir={COPY[lang].dir} lang={lang} className="grid min-h-[100dvh] place-items-center px-6 text-center" style={{ background: pal.bg, color: pal.ink }}>
        <div className="max-w-md">
          <h1 className="display text-4xl">{t.title}</h1>
          <p className="mt-4 text-lg opacity-85">{t.body}</p>
          <button
            onClick={() => location.reload()}
            className="mt-8 rounded-full border-0 px-6 py-3 text-lg font-black"
            style={{ background: pal.accent, color: pal.bg }}
          >
            {t.reload}
          </button>
        </div>
      </div>
    );
  }
}
