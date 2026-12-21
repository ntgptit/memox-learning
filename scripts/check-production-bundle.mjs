#!/usr/bin/env node
// Asserts that the production build holds none of the development-only code (the dev gallery, /dev/theme-gallery): run by `pnpm build` of apps/web right after
// `vite build`, so every production build (the gate, CI, Vercel) is checked by the build that makes it, with no build of its own.
//   node scripts/check-production-bundle.mjs [dist folder]     default: apps/web/dist
// The e2e build (VITE_E2E=1, which Playwright and scripts/e2e-build.mjs make) keeps the dev routes on purpose (vite.config.ts), so there the check does not
// apply. A missing or empty output fails: a check that found nothing to look at must not pass.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
/** What only the dev gallery holds: its route path and chunk name, its title, and the attributes its checks read. */
export const DEV_MARKERS = ['theme-gallery', 'StudyBloom theme gallery', 'data-gallery-', 'data-expected-background', 'Component Workbench', 'Composition Gallery', 'studybloom-workbench-height', 'data-showcase-section', 'ebook-lab', 'data-ebook-lab', 'Ebook Template Lab']
const TEXT_FILE = /\.(?:m?js|css|html|json|map|webmanifest|txt|svg)$/

function files(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) files(path, out)
    else out.push(path)
  }
  return out
}

/** The development-only markers found in a build output: file names and file contents. Throws when there is no output to look at. */
export function findDevCode(dist) {
  if (!existsSync(join(dist, 'index.html')) || !statSync(dist).isDirectory()) throw new Error(`${dist} holds no build (no index.html): nothing was checked`)
  const all = files(dist)
  if (all.length < 2) throw new Error(`${dist} holds only ${all.length} file(s): nothing was checked`)
  const found = []
  for (const file of all) {
    const name = relative(dist, file).split(sep).join('/')
    for (const marker of DEV_MARKERS) if (name.includes(marker)) found.push(`${name}: file name contains "${marker}"`)
    if (!TEXT_FILE.test(file)) continue
    const text = readFileSync(file, 'utf8')
    for (const marker of DEV_MARKERS) if (text.includes(marker)) found.push(`${name}: contains "${marker}"`)
  }
  return found
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.env.VITE_E2E === '1') {
    console.log('check-production-bundle: skipped, this is the e2e build (it keeps the dev routes on purpose)')
  } else {
    const dist = resolve(process.argv[2] ?? join(ROOT, 'apps/web/dist'))
    try {
      const found = findDevCode(dist)
      if (found.length > 0) {
        console.error(`check-production-bundle: development-only code is in the production build:\n- ${found.join('\n- ')}\nA route file named dev.* must be left out by routeFileIgnorePattern in apps/web/vite.config.ts.`)
        process.exit(1)
      }
      console.log(`check-production-bundle: OK, no development-only code in ${relative(ROOT, dist) || dist}`)
    } catch (error) {
      console.error(`check-production-bundle: ${error.message}`)
      process.exit(1)
    }
  }
}
