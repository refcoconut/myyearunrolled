import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import fs from 'node:fs';
import path from 'node:path';

const SKIP_DIRS = /^(direct_messages|direct-messages|grok_chat_media|moments|assets)/;

function devArchive(dir: string | undefined): Plugin {
  return {
    name: 'dev-archive',
    apply: 'serve',
    configureServer(server) {
      if (!dir) return;
      const root = path.resolve(dir);
      server.middlewares.use('/__dev-archive', (req, res) => {
        const url = decodeURIComponent((req.url || '/').split('?')[0]);
        if (url === '/__list') {
          const out: string[] = [];
          const walk = (d: string, rel: string) => {
            for (const e of fs.readdirSync(d, { withFileTypes: true })) {
              if (e.name.startsWith('.')) continue;
              const r = rel ? `${rel}/${e.name}` : e.name;
              if (e.isDirectory()) {
                if (!SKIP_DIRS.test(e.name)) walk(path.join(d, e.name), r);
              } else out.push(r);
            }
          };
          walk(root, '');
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(out));
          return;
        }
        const file = path.resolve(root, '.' + url);
        if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
          res.statusCode = 404;
          res.end('not found');
          return;
        }
        fs.createReadStream(file).pipe(res);
      });
    },
  };
}

// connect-src allows exactly one other origin, the telemetry host, and only when a
// PostHog key is set for the build. Without a key the page can reach no other site.
// base-uri is 'self', not 'none': html-to-image resolves the font URLs in our CSS with a
// <base> element, and without it the share cards fall back to a system font.
function cspFor(telemetryOrigin: string | null) {
  const connect = ["'self'", 'blob:', 'data:', ...(telemetryOrigin ? [telemetryOrigin] : [])].join(' ');
  return `default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; font-src 'self' data:; connect-src ${connect}; media-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'none'`;
}

function csp(telemetryOrigin: string | null): Plugin {
  return {
    name: 'csp',
    apply: 'build',
    transformIndexHtml(html) {
      return html.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${cspFor(telemetryOrigin)}" />`);
    },
  };
}

// The text font is otherwise found only once the app has drawn its first text, which then appears
// in a fallback font and moves when Rubik arrives (a layout shift). Preloaded, it is there in time.
// Both subsets are listed here; English pages drop the Hebrew one (src/seo/head.ts).
const PRELOAD_FONTS: Record<string, RegExp> = { latin: /rubik-latin-wght-normal-[\w-]+\.woff2$/, hebrew: /rubik-hebrew-wght-normal-[\w-]+\.woff2$/ };

function fontPreload(): Plugin {
  return {
    name: 'font-preload',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        const files = Object.keys(ctx.bundle ?? {});
        const links = Object.entries(PRELOAD_FONTS).map(([subset, re]) => {
          const file = files.find((f) => re.test(f));
          if (!file) throw new Error(`font-preload: no ${subset} Rubik file in the build`);
          return `<link rel="preload" href="./${file}" as="font" type="font/woff2" crossorigin data-font="${subset}" />`;
        });
        return html.replace(/(<title>)/, `${links.join('\n    ')}\n    $1`);
      },
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const telemetryOrigin = env.VITE_POSTHOG_KEY ? new URL(env.VITE_POSTHOG_HOST || 'https://eu.i.posthog.com').origin : null;
  const pkg = JSON.parse(fs.readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };
  const version = `${pkg.version}+${(process.env.GITHUB_SHA || 'local').slice(0, 7)}`;
  return {
    base: './',
    plugins: [react(), tailwindcss(), devArchive(env.ARCHIVE_DIR), csp(telemetryOrigin), fontPreload()],
    define: { __APP_VERSION__: JSON.stringify(version) },
    worker: { format: 'es' },
    server: { port: 5199 },
    test: { environment: 'node', include: ['tests/**/*.test.ts'] },
  } as any;
});
