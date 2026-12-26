/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url'

import tailwindcss from '@tailwindcss/vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

import { resolveBuildMeta } from './src/infrastructure/logging/build-meta.ts'

/** Built file names of the Korean font (Noto Sans KR, index.css): split into many unicode subsets, so only the subsets a page draws are fetched. */
const OPTIONAL_FONT_FILES = ['noto-sans-kr', 'noto-serif-kr', 'nanum-pen-script', 'nanum-brush-script', 'nanum-myeongjo', 'hi-melody', 'crimson-pro', 'source-sans-3', 'be-vietnam-pro-latin-100'].map((font) => `**/assets/${font}-*.woff2`)
const EBOOK_VOLUME_CHUNKS = ['**/assets/ebook-vol-*.{js,css}', '**/assets/ebook-series-*.{js,css}']

/**
 * Every volume pack `packages/ebook-templates/src/volumes/<series>/<book>/` gets its own lazy chunk `ebook-vol-<series>-<book>`, so a new
 * book needs no change here. The volume's manifest module and its custom-block schemas stay in the registry's chunk: the registry imports them
 * statically to know the template version and to validate custom blocks without loading the volume's kit.
 */
const EBOOK_VOLUME_MODULE = /[\\/]packages[\\/]ebook-templates[\\/]src[\\/]volumes[\\/]([^\\/]+)[\\/]([^\\/]+)[\\/]/
const EBOOK_VOLUME_EAGER_MODULE = /(?:[\\/]manifest\.ts|\.schema\.ts)$/

function ebookVolumeChunkName(moduleId: string): string | null {
  if (EBOOK_VOLUME_EAGER_MODULE.test(moduleId)) return null
  const match = EBOOK_VOLUME_MODULE.exec(moduleId)
  return match ? `ebook-vol-${match[1]}-${match[2]}` : null
}

/**
 * Development-only routes (owner, 2026-11-27): a route file named `dev.*` (today `/dev`, the MemoX component showcase) exists in
 * `pnpm dev`, the tests and the e2e build (VITE_E2E=1), and is left out of every other build with the router plugin's own `routeFileIgnorePattern`, so neither the
 * route nor its modules reach the production bundle. That build writes its route tree to a git-ignored file under .tanstack/ and the router imports it there
 * through an alias, so `pnpm build` never rewrites the committed src/app/routeTree.gen.ts (which keeps the dev routes for the type checker).
 */
const DEV_ROUTE_FILES = '^dev[_.]'
const PRODUCTION_ROUTE_TREE = fileURLToPath(new URL('./.tanstack/routeTree.production.gen.ts', import.meta.url))

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => {
  const leavesOutDevRoutes = command === 'build' && process.env.VITE_E2E !== '1'
  const viteEnv = loadEnv(mode, fileURLToPath(new URL('.', import.meta.url)), 'VITE_')
  const supabaseUrl = viteEnv.VITE_SUPABASE_URL?.trim()
  return {
    server: supabaseUrl
      ? {
          proxy: {
            '/__supabase/functions/v1/media': {
              target: supabaseUrl,
              changeOrigin: true,
              rewrite: (path) => path.replace(/^\/__supabase/, ''),
              configure: (proxy) => {
                proxy.on('proxyReq', (proxyReq) => {
                  proxyReq.removeHeader('origin')
                })
              },
            },
          },
        }
      : undefined,
    // Which deploy a client log came from (Cloudflare Workers Builds / Pages, with Vercel fallback).
    define: (() => {
      const buildMeta = resolveBuildMeta(process.env)
      return {
        __APP_VERSION__: JSON.stringify(buildMeta.version),
        __APP_ENV__: JSON.stringify(buildMeta.env),
      }
    })(),
    plugins: [
      // Must run before the React plugin so route files are transformed first.
      tanstackRouter({
        target: 'react',
        autoCodeSplitting: true,
        routesDirectory: './src/routes',
        generatedRouteTree: leavesOutDevRoutes ? PRODUCTION_ROUTE_TREE : './src/app/routeTree.gen.ts',
        routeFileIgnorePattern: leavesOutDevRoutes ? DEV_ROUTE_FILES : undefined,
      }),
      react(),
      tailwindcss(),
      // WBS 6.1: installable, and the app shell works offline after the first visit.
      VitePWA({
        // The e2e build (VITE_E2E=1) is for checks, which block the service worker anyway: no service worker or precache, a faster build (M24, 24.1t).
        disable: process.env.VITE_E2E === '1',
        // The new version waits for the learner to reload (a toast), never mid-answer.
        registerType: 'prompt',
        injectRegister: false,
        includeAssets: ['favicon.ico', 'icons/favicon-16.png', 'icons/favicon-32.png', 'icons/apple-touch-icon-180.png'],
        manifest: {
          name: 'MemoX',
          short_name: 'MemoX',
          description: 'Flashcards và lặp lại ngắt quãng.',
          lang: 'vi',
          start_url: '/',
          scope: '/',
          display: 'standalone',
          // --background of :root in src/index.css (tokens-contrast.contract.test.ts keeps them equal).
          background_color: '#ffffff',
          theme_color: '#ffffff',
          icons: [
            { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          // Shows server pushes and opens the app on tap (public/push-sw.js).
          importScripts: ['push-sw.js'],
          // App code, styles, fonts and the SQLite WASM are precached, so a signed-in reload
          // opens the local database offline right after the first visit.
          globPatterns: ['**/*.{js,css,html,woff2,svg,png}', 'assets/wa-sqlite-async-*.wasm'],
          // The Korean font's subsets are not precached: a page downloads the ones it draws, and the runtime cache below keeps them for
          // offline use after that. Be Vietnam Pro (the interface font) is precached.
          globIgnores: [...OPTIONAL_FONT_FILES, ...EBOOK_VOLUME_CHUNKS],
          runtimeCaching: [
            {
              urlPattern: ({ url }) => url.pathname.startsWith('/assets/') && url.pathname.endsWith('.woff2'),
              handler: 'CacheFirst',
              options: { cacheName: 'interface-fonts', expiration: { maxEntries: 260 } },
            },
            {
              urlPattern: ({ url }) =>
                url.pathname.startsWith('/assets/') && (url.pathname.includes('ebook-vol-') || url.pathname.includes('ebook-series-')),
              handler: 'CacheFirst',
              options: { cacheName: 'ebook-template-packs', expiration: { maxEntries: 80 } },
            },
          ],
          maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
          navigateFallback: '/index.html',
        },
      }),
    ],
    // @powersync/web ships web workers and WASM: pre-bundling breaks their URLs
    // (https://github.com/vitejs/vite/issues/11672), and its workers are ES modules.
    optimizeDeps: {
      exclude: ['@powersync/web'],
    },
    worker: {
      format: 'es',
    },
    build: {
      // Gzip sizes of every chunk in the log: slow and unread (M24, 24.1t).
      reportCompressedSize: false,
      rolldownOptions: {
        output: {
          // Libraries that change rarely get their own long-cached chunks, so the
          // app chunk (code + messages) stays small as features grow.
          codeSplitting: {
            groups: [
              { name: 'react', test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
              { name: 'supabase', test: /[\\/]node_modules[\\/]@supabase[\\/]/ },
              { name: 'ebook-vol-font-noto-serif-kr', test: /[\\/]node_modules[\\/]@fontsource[\\/]noto-serif-kr[\\/]/ },
              { name: 'ebook-vol-font-nanum-pen-script', test: /[\\/]node_modules[\\/]@fontsource[\\/]nanum-pen-script[\\/]/ },
              { name: 'ebook-vol-font-nanum-brush-script', test: /[\\/]node_modules[\\/]@fontsource[\\/]nanum-brush-script[\\/]/ },
              { name: 'ebook-vol-font-nanum-myeongjo', test: /[\\/]node_modules[\\/]@fontsource[\\/]nanum-myeongjo[\\/]/ },
              { name: 'ebook-vol-font-hi-melody', test: /[\\/]node_modules[\\/]@fontsource[\\/]hi-melody[\\/]/ },
              { name: 'ebook-vol-font-crimson-pro', test: /[\\/]node_modules[\\/]@fontsource[\\/]crimson-pro[\\/]/ },
              { name: 'ebook-vol-font-source-sans-3', test: /[\\/]node_modules[\\/]@fontsource[\\/]source-sans-3[\\/]/ },
              { name: ebookVolumeChunkName, debugName: 'ebook-volumes', test: EBOOK_VOLUME_MODULE },
              { name: 'ebook-series', test: /[\\/]packages[\\/]ebook-templates[\\/]src[\\/]series[\\/]/ },
            ],
          },
        },
      },
    },
    resolve: {
      alias: [
        { find: '@', replacement: fileURLToPath(new URL('./src', import.meta.url)) },
        // src/app/router.ts imports `./routeTree.gen`; a production build reads the tree it wrote without the dev routes.
        ...(leavesOutDevRoutes ? [{ find: /^\.\/routeTree\.gen$/, replacement: PRODUCTION_ROUTE_TREE }] : []),
      ],
    },
    test: {
      alias: { 'virtual:pwa-register/react': fileURLToPath(new URL('./tests/pwa-register-stub.ts', import.meta.url)) },
      setupFiles: ['./tests/setup.ts'],
      css: false,
      // Each isolated test file starts a new worker, which compiles jsdom, React and the other packages again: Node's compile cache keeps the
      // compiled code on disk between workers and runs (about 10% of a full run, 2026-12-11). Vitest turns it off itself for v8 coverage;
      // NODE_DISABLE_COMPILE_CACHE=1 turns it off by hand.
      env: { NODE_COMPILE_CACHE: process.env.NODE_COMPILE_CACHE ?? fileURLToPath(new URL('./node_modules/.cache/node-compile', import.meta.url)) },
      // Component tests (*.test.tsx) need a DOM; plain TypeScript tests (*.test.ts) run in node, where jsdom setup
      // would be most of their time. A .ts test that needs a DOM says so with `// @vitest-environment jsdom`.
      projects: [
        { extends: true, test: { name: 'dom', environment: 'jsdom', include: ['src/**/*.test.tsx', 'tests/**/*.test.tsx'] } },
        // The node tests share one module registry per worker (isolate: false): importing the module graph again for each
        // of ~130 files was most of their time. A .ts test must not leave module state or a vi.mock behind for the next file.
        { extends: true, test: { name: 'node', environment: 'node', isolate: false, include: ['src/**/*.test.ts', 'tests/**/*.test.ts'] } },
      ],
    },
  }
})
