/**
 * Regenerates the app icons (favicon, PWA manifest icons, Apple touch icon) from one mark:
 * a stack of two flashcards with a spark, on a deep violet tile (owner's pick, 2026-11-14).
 * Run after changing the mark or its colours: `pnpm --filter @memox/web icons`, then commit `public/`.
 *
 * The mark's colours are the app icon's own (brand asset, owner's pick 2026-11-14), independent of the UI theme
 * (official shadcn default neutral since 2026-11-15); the tile is a darker violet so the cards stand out.
 */
import { writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

import { chromium } from '@playwright/test'

const TILE_STOPS = [
  [0, '#3a2c9a'],
  [0.6, '#221a5c'],
  [1, '#14152a'],
]
const SPARK_STOPS = [
  [0, '#7b5cff'],
  [1, '#2f8fe0'],
]
const CARD = '#ffffff'
const BACK_CARD_OPACITY = 0.22

const PUBLIC_DIR = fileURLToPath(new URL('../public/', import.meta.url))

function gradient(id, stops) {
  const stopTags = stops.map(([offset, color]) => `<stop offset="${offset}" stop-color="${color}"/>`).join('')
  return `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">${stopTags}</linearGradient>`
}

/**
 * Builds the icon on a 100×100 grid.
 * @param {object} options
 * @param {number} options.radius corner radius of the tile (0 = full bleed square)
 * @param {number} options.markScale size of the cards relative to the tile (maskable icons need the safe zone)
 */
function iconSvg({ radius, markScale }) {
  // Scale around the tile centre so a smaller mark stays centred.
  const transform = `translate(50 50) scale(${markScale}) translate(-50 -50)`
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">' +
    `<defs>${gradient('tile', TILE_STOPS)}${gradient('spark', SPARK_STOPS)}</defs>` +
    `<rect width="100" height="100" rx="${radius}" fill="url(#tile)"/>` +
    `<g transform="${transform}">` +
    `<rect x="27" y="22" width="44" height="56" rx="10" fill="${CARD}" fill-opacity="${BACK_CARD_OPACITY}" transform="rotate(-16 50 50) translate(-3 0)"/>` +
    `<g transform="rotate(7 50 50)">` +
    `<rect x="29" y="22" width="44" height="56" rx="10" fill="${CARD}"/>` +
    '<path d="M51 39C52.5 47 54 48.5 62 50 54 51.5 52.5 53 51 61 49.5 53 48 51.5 40 50 48 48.5 49.5 47 51 39Z" fill="url(#spark)"/>' +
    '</g></g></svg>'
  )
}

const ROUNDED = iconSvg({ radius: 22, markScale: 1 })

const PNG_ICONS = [
  // Manifest "any" icons keep transparent rounded corners, like the favicon.
  { file: 'icons/icon-192.png', size: 192, svg: ROUNDED },
  { file: 'icons/icon-512.png', size: 512, svg: ROUNDED },
  // Maskable: full bleed, cards inside the 80 % safe circle (the launcher crops the rest).
  { file: 'icons/maskable-512.png', size: 512, svg: iconSvg({ radius: 0, markScale: 0.85 }) },
  // iOS rounds the corners itself and shows transparency as black, so the tile is a full square.
  { file: 'icons/apple-touch-icon-180.png', size: 180, svg: iconSvg({ radius: 0, markScale: 1 }) },
]

async function renderPng(page, { file, size, svg }) {
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(
    `<html><body style="margin:0"><img src="data:image/svg+xml,${encodeURIComponent(svg)}" width="${size}" height="${size}" style="display:block"></body></html>`,
  )
  await page.locator('img').evaluate((img) => img.decode())
  await page.screenshot({ path: `${PUBLIC_DIR}${file}`, omitBackground: true })
  console.log(`wrote public/${file} (${size}×${size})`)
}

const browser = await chromium.launch()
try {
  const page = await browser.newPage({ deviceScaleFactor: 1 })
  for (const icon of PNG_ICONS) await renderPng(page, icon)
  await writeFile(`${PUBLIC_DIR}favicon.svg`, `${ROUNDED}\n`)
  console.log('wrote public/favicon.svg')
} finally {
  await browser.close()
}
