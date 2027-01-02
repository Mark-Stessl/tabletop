import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
// @ts-expect-error a plain script
import { patchDays } from '../scripts/patchdays.mjs';

// Vite writes the licence texts of everything it bundles into lizenzen.txt. This adds the few it
// misses: a package without a licence file, and what reaches the build as CSS or from public/.
function moreLicences(): Plugin {
  const read = (path: string) => readFileSync(new URL(`../node_modules/${path}`, import.meta.url), 'utf8').trim();
  return {
    name: 'more-licences',
    apply: 'build',
    writeBundle({ dir }) {
      const file = `${dir}/lizenzen.txt`;
      // @react-three/fiber ships no LICENSE file; this is the one from its repository
      const mit = read('tailwindcss/LICENSE').replace(/Copyright \(c\).*/, 'Copyright (c) 2019-2025 Poimandres');
      writeFileSync(file, readFileSync(file, 'utf8').replace(/^## @react-three\/fiber .*$/m, (head) => `${head}\n\n${mit}`));
      appendFileSync(file, `\n## tailwindcss (MIT)\n\n${read('tailwindcss/LICENSE')}\n`);
      // the Draco decoder in public/draco is Google's; the Apache text is the same one Rapier ships
      const apache = read('@dimforge/rapier3d-compat/LICENSE').replace(/Copyright 2020 Dimforge EURL/, 'Copyright The Draco Authors');
      appendFileSync(file, `\n## Draco, https://github.com/google/draco (Apache-2.0)\n\n${apache}\n`);
    },
  };
}

// `virtual:patches`: the patch notes by day (scripts/patchdays.mjs), for "Was ist neu?" on the home page
function patches(): Plugin {
  return {
    name: 'patches',
    resolveId: (id) => (id === 'virtual:patches' ? '\0patches' : null),
    load(id) {
      if (id !== '\0patches') return null;
      this.addWatchFile(fileURLToPath(new URL('../docs/notes/PATCHNOTES.md', import.meta.url)));
      return `export default ${JSON.stringify(patchDays().slice(0, 11))}`;
    },
  };
}

// On GitHub Pages the site lives under /<repo>/; BASE_PATH is set by the deploy workflow.
export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  plugins: [react(), tailwindcss(), patches(), moreLicences()],
  build: { license: { fileName: 'lizenzen.txt' }, rollupOptions: { input: ['index.html', 'schiffe.html','eialarm.html'] } },
  server: { port: 5173, host: true },
});
