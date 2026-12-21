import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

// Capacitor 8 sync catches copy errors, so run this idempotent check again at sync:after.
if (process.env.CAPACITOR_PLATFORM_NAME === 'android') {
  const assets = join(process.env.CAPACITOR_ROOT_DIR, 'android/app/src/main/assets')
  const config = JSON.parse(readFileSync(join(assets, 'capacitor.config.json'), 'utf8'))
  const bars = config.plugins?.SystemBars
  if (bars?.insetsHandling !== 'native' || bars.initialViewportFitValueHint !== 'contain') {
    throw new Error('Android requires native SystemBars with initialViewportFitValueHint=contain')
  }

  const path = join(assets, 'public/index.html')
  const html = readFileSync(path, 'utf8')
  const tags = html.match(/<meta\b[^>]*\bname=["']viewport["'][^>]*>/gi) ?? []
  const fit = /\bviewport-fit=(cover|contain)\b/g
  if (tags.length !== 1 || tags[0].match(fit)?.length !== 1) {
    throw new Error('Expected one viewport meta tag with one viewport-fit directive in Android index.html')
  }
  const next = html.replace(tags[0], () => tags[0].replace(fit, 'viewport-fit=contain'))
  if (next !== html) writeFileSync(path, next)
}
