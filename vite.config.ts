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

const CSP =
  "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; font-src 'self' data:; connect-src 'self' blob: data:; media-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'none'";

function csp(): Plugin {
  return {
    name: 'csp',
    apply: 'build',
    transformIndexHtml(html) {
      return html.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    base: './',
    plugins: [react(), tailwindcss(), devArchive(env.ARCHIVE_DIR), csp()],
    worker: { format: 'es' },
    server: { port: 5199 },
    test: { environment: 'node', include: ['tests/**/*.test.ts'] },
  } as any;
});
