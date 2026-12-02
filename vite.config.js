import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Writes the list of built JS/CSS files into dist/sw.js so the installed app
// can open any page offline, and versions the caches by build so each deploy
// replaces the old files instead of piling them up.
function serviceWorkerPrecache() {
  let outDir = 'dist';
  return {
    name: 'zevon-sw-precache',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir;
    },
    writeBundle(_options, bundle) {
      const assets = Object.keys(bundle)
        .filter((f) => f.startsWith('assets/') && /\.(js|css)$/.test(f))
        .map((f) => `/${f}`)
        .sort();
      const version = createHash('sha256').update(assets.join()).digest('hex').slice(0, 10);
      const file = resolve(outDir, 'sw.js');
      const src = readFileSync(file, 'utf8')
        .replace("const VERSION = 'v1';", `const VERSION = '${version}';`)
        .replace('const BUILD_ASSETS = [];', `const BUILD_ASSETS = ${JSON.stringify(assets)};`);
      writeFileSync(file, src);
    },
  };
}

export default defineConfig({
  plugins: [react(), serviceWorkerPrecache()],
  build: {
    rolldownOptions: {
      output: {
        // Libraries change far less often than the shop's own code, so they
        // get their own files: after a deploy, returning visitors only
        // download what actually changed.
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler|react-router|react-router-dom)[\\/]/ },
            { name: 'motion', test: /node_modules[\\/](gsap|lenis)[\\/]/ },
          ],
        },
      },
    },
  },
  server: {
    port: process.env.PORT ? Number(process.env.PORT) : 5173,
    proxy: {
      // Image uploads go straight to Cloudinary now (absolute URLs), so this
      // is the only proxy needed for local dev.
      '/api': {
        target: `http://localhost:${process.env.API_PORT || 4000}`,
        changeOrigin: true,
      },
    },
  },
});
