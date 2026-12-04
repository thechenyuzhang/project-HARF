import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

const dir = import.meta.dirname;

// Endereços antigos do harf.media que continuam funcionando, levando para as páginas novas
const OLD_URLS = { archive: '../archive.html', share: '../share.html', privacy: '../privacy.html', about: '../#about' };
const redirect = (to) => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>HARF</title>
    <script>
      const target = new URL(${JSON.stringify(to)}, location.href);
      target.search = location.search;
      if (!target.hash) target.hash = location.hash;
      location.replace(target.href);
    </script>
    <noscript><meta http-equiv="refresh" content="0; url=${to}" /></noscript>
    <meta name="robots" content="noindex" />
  </head>
  <body>
    <p>This page has moved. <a href="${to}">Continue to HARF</a>.</p>
  </body>
</html>
`;

// A timeline é estática. O arquivo de depoimentos é lido do Amplify pelo navegador.
export default defineConfig({
  base: './',
  build: {
    rollupOptions: {
      input: {
        main: resolve(dir, 'index.html'),
        archive: resolve(dir, 'archive.html'),
        timeline: resolve(dir, 'timeline.html'),
        share: resolve(dir, 'share.html'),
        privacy: resolve(dir, 'privacy.html'),
      },
    },
  },
  plugins: [{
    name: 'harf-publish',
    closeBundle() {
      mkdirSync(resolve(dir, 'dist/data'), { recursive: true });
      cpSync(resolve(dir, 'data/timeline.json'), resolve(dir, 'dist/data/timeline.json'));
      for (const [path, to] of Object.entries(OLD_URLS)) {
        mkdirSync(resolve(dir, 'dist', path), { recursive: true });
        writeFileSync(resolve(dir, 'dist', path, 'index.html'), redirect(to));
      }
    },
  }],
});
