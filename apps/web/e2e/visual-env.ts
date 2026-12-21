/**
 * The fixed environment of the visual baseline (e2e/visual-*.spec.ts), read by playwright.config.ts and e2e/visual.ts.
 * Constants only: the config imports this file. Changing a value here changes every baseline screenshot.
 * How the baseline works and how to update it: docs/runbooks/visual-regression.md.
 */

/** The two Playwright projects that run the visual specs, and nothing else. */
export const VISUAL_MOBILE = 'visual-mobile'
export const VISUAL_DESKTOP = 'visual-desktop'

/** Spec files of the baseline; every other spec stays in the `mobile` and `desktop` projects. */
export const VISUAL_SPECS = /visual-[^/]*\.spec\.ts$/

/** Screenshot viewports: the phone the app is designed for first, and a desktop wide enough for the sidebar and a full content column. */
export const VISUAL_VIEWPORT = {
  [VISUAL_MOBILE]: { width: 360, height: 740 },
  [VISUAL_DESKTOP]: { width: 1280, height: 800 },
} as const

/**
 * Widths at which each project also runs the geometry checks, without a screenshot: the width where the bottom bar
 * becomes a sidebar (768). The phone is checked at its screenshot width only, 360 px (owner, 2026-11-13: no 320 px checks).
 */
export const GEOMETRY_ONLY_WIDTHS: Record<string, readonly number[]> = {
  [VISUAL_MOBILE]: [],
  [VISUAL_DESKTOP]: [768],
}

/** One CSS px per image px on every project: small files, and the same image whatever the device's pixel ratio. */
export const VISUAL_DEVICE_SCALE = 1

/**
 * How far a pixel's colour may be from the baseline before it counts as different (0 = identical, 1 = anything; Playwright's
 * default is 0.2). At 0.02 a shift of about five levels out of 255 on a surface is caught; the count of differing pixels
 * allowed stays zero.
 */
export const VISUAL_COLOUR_THRESHOLD = 0.02

/** Formats of dates and numbers do not follow the machine that runs the specs. */
export const VISUAL_LOCALE = 'vi-VN'
export const VISUAL_TIMEZONE = 'Asia/Ho_Chi_Minh'

/**
 * "Now" of every visual test (page clock): after the seeded cards were answered, so due cards are due on every run.
 * It must stay in the past: the fake session of openSignedIn expires an hour after the real time of the run.
 */
export const VISUAL_NOW = '2026-01-15T05:00:00.000Z'

/**
 * Whether screenshots are compared in this run. The baseline images were recorded on Linux with the Chromium that
 * @playwright/test pins; text is rasterised differently on other systems, and a CI runner has not been checked against
 * them yet. Elsewhere the visual specs still run their geometry checks. VISUAL_SCREENSHOTS=1 or =0 overrides.
 */
export function comparesScreenshots(env: NodeJS.ProcessEnv = process.env, platform: string = process.platform): boolean {
  if (env.VISUAL_SCREENSHOTS === '1') return true
  if (env.VISUAL_SCREENSHOTS === '0') return false
  return platform === 'linux' && env.CI === undefined
}
