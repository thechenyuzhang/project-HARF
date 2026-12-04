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
    <meta http-equiv="refresh" content="0; url=${to}" />
    <meta name="robots" content="noindex" />
  </head>
  <body>
    <p>This page has moved. <a href="${to}">Continue to HARF</a>.</p>
  </body>
</html>
`;

// Cinco páginas. Os dados (data/*.json) são lidos pelo navegador enquanto o site roda, então vão
// junto para a pasta publicada sem passar pelo empacotamento. base './': todos os endereços ficam
// relativos, e o site funciona tanto na raiz de um domínio quanto numa subpasta.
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
      // só os dados; o README é documentação interna e não vai para o site
      cpSync(resolve(dir, 'data'), resolve(dir, 'dist/data'), { recursive: true, filter: (src) => !src.endsWith('README.md') });
      for (const [path, to] of Object.entries(OLD_URLS)) {
        mkdirSync(resolve(dir, 'dist', path), { recursive: true });
        writeFileSync(resolve(dir, 'dist', path, 'index.html'), redirect(to));
      }
    },
  }],
});
