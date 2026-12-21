import { defineConfig, devices } from '@playwright/test'

import { FULL_RUN } from './e2e/run-mode.js'
import { VISUAL_COLOUR_THRESHOLD, VISUAL_DESKTOP, VISUAL_DEVICE_SCALE, VISUAL_LOCALE, VISUAL_MOBILE, VISUAL_SPECS, VISUAL_TIMEZONE, VISUAL_VIEWPORT } from './e2e/visual-env.js'

const PORT = 4173
const isCI = process.env.CI !== undefined

/**
 * Chromium names a download from the process locale: under POSIX/C (a bare container or CI shell)
 * a non-ASCII file name such as "한국어-어휘.xlsx" falls back to "download". Force UTF-8 for the browser.
 */
const browserEnv = process.platform === 'linux' ? { ...process.env, LC_ALL: 'C.UTF-8', LANG: 'C.UTF-8' } : process.env

/**
 * End-to-end tests run against the production build (vite preview), the same
 * bundle users get. Specs live in e2e/ and use the *.spec.ts suffix so Vitest
 * (which picks up *.test.ts) never runs them.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  // Playwright defaults to half the cores; locally the gate waits on this run, so use them all.
  workers: isCI ? undefined : '100%',
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: isCI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    // The build registers a service worker; requests it serves bypass page.route, which the
    // signed-in specs use to cut the backend. Only e2e/pwa.spec.ts turns it back on.
    serviceWorkers: 'block',
    launchOptions: { env: browserEnv as Record<string, string> },
  },
  // Baseline screenshots sit next to the specs, one folder per visual project, without the platform in the name:
  // they are compared only where they were recorded (comparesScreenshots in e2e/visual-env.ts).
  snapshotPathTemplate: '{testDir}/__screenshots__/{projectName}/{arg}{ext}',
  expect: {
    // No pixel may differ (Playwright's default), and "differ" is stricter than the default: at the default colour
    // threshold of 0.2 a surface token moved by ten levels out of 255 passed unnoticed (the mutation runs in
    // docs/runbooks/visual-regression.md). The fixtures make the pages deterministic, so nothing here needs slack.
    toHaveScreenshot: { animations: 'disabled', caret: 'hide', scale: 'css', threshold: VISUAL_COLOUR_THRESHOLD },
  },
  // The app is phone-first: a development run keeps the phone project; a full run adds the desktop (e2e/run-mode.ts).
  // The visual baseline (e2e/visual-*.spec.ts) has its own two projects with a fixed viewport, pixel ratio, locale and
  // time zone, in every run; the functional specs never run in them, nor the visual specs in the other two.
  projects: [
    ...(FULL_RUN ? [{ name: 'desktop', testIgnore: VISUAL_SPECS, use: { ...devices['Desktop Chrome'] } }] : []),
    { name: 'mobile', testIgnore: VISUAL_SPECS, use: { ...devices['Pixel 7'] } },
    {
      name: VISUAL_MOBILE,
      testMatch: VISUAL_SPECS,
      use: { ...devices['Pixel 7'], viewport: VISUAL_VIEWPORT[VISUAL_MOBILE], deviceScaleFactor: VISUAL_DEVICE_SCALE, locale: VISUAL_LOCALE, timezoneId: VISUAL_TIMEZONE },
    },
    {
      name: VISUAL_DESKTOP,
      testMatch: VISUAL_SPECS,
      use: { ...devices['Desktop Chrome'], viewport: VISUAL_VIEWPORT[VISUAL_DESKTOP], deviceScaleFactor: VISUAL_DEVICE_SCALE, locale: VISUAL_LOCALE, timezoneId: VISUAL_TIMEZONE },
    },
  ],
  webServer: {
    command: `pnpm build && pnpm exec vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    // VITE_E2E exposes a hook that lets specs seed the local database (src/app/providers/e2e-hooks.ts).
    env: { VITE_E2E: '1' },
    // Always build fresh: the merge gate relies on this build, and a reused preview server may serve an old one.
    // E2E_REUSE_SERVER=1 reuses a preview already running while iterating on a spec.
    reuseExistingServer: process.env.E2E_REUSE_SERVER === '1',
    timeout: 120_000,
  },
})
