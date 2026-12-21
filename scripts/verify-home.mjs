#!/usr/bin/env node
// Visual check of the learner's home with FIXTURE data (dev and e2e builds only; the fixtures live in scripts/home-fixture.mjs and never reach the app):
//   node scripts/verify-home.mjs [--out <dir>] [--widths 360,1920] [--modes light,dark] [--state full|new] [--base http://localhost:4173]
// Needs a build made with VITE_E2E=1 (scripts/e2e-build.mjs) served by `vite preview --outDir dist-e2e --port 4173`. Writes <width>-<mode>.png (the whole page, as a
// tall viewport because the desktop shell scrolls inside itself) and <width>-<mode>-fold.png (the first screen), and prints the horizontal overflow of each.
import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { browserLaunchOptions, requirePlaywright } from './browser-check.mjs'
import { openHome } from './home-fixture.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

function parse(argv) {
  const options = { out: '', widths: '360,1920', modes: 'light,dark', state: 'full', base: 'http://localhost:4173' }
  for (let index = 0; index < argv.length; index += 2) {
    const flag = argv[index]
    if (!flag.startsWith('--') || !(flag.slice(2) in options)) throw new Error(`Unknown option ${flag}`)
    options[flag.slice(2)] = argv[index + 1]
  }
  return options
}

async function run(options) {
  const { chromium } = requirePlaywright()
  const out = options.out || resolve(ROOT, '.verify-home')
  mkdirSync(out, { recursive: true })
  const browser = await chromium.launch(browserLaunchOptions())
  for (const width of options.widths.split(',').map(Number)) {
    for (const mode of options.modes.split(',')) {
      const { context, page } = await openHome(browser, { base: options.base, width, mode, state: options.state })
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      console.log(`${width} ${mode}: horizontal overflow ${overflow}px`)
      await page.screenshot({ path: resolve(out, `${width}-${mode}-fold.png`) })
      await page.setViewportSize({ width, height: 2600 })
      await page.waitForTimeout(800)
      await page.screenshot({ path: resolve(out, `${width}-${mode}.png`) })
      await context.close()
    }
  }
  await browser.close()
  console.log(`images in ${out}`)
}

run(parse(process.argv.slice(2))).catch((error) => { console.error(error); process.exit(1) })
