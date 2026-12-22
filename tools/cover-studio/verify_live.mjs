#!/usr/bin/env node
/**
 * Sign into MemoX in headless Chromium, scroll each target route so lazy-loaded covers finish loading,
 * assert every `main img` loads cleanly, and save full-page PNG screenshots for visual verification.
 *
 * Example:
 *   node tools/cover-studio/verify_live.mjs --out .verify-screen/generated-covers
 *   node tools/cover-studio/verify_live.mjs --base-url https://memox-learning.vercel.app --routes /ebooks,/stories --out .verify-screen/generated-covers
 */
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { loadEnvFile } from './deploy_covers.mjs'

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')

function parseArgs(argv) {
  const args = {
    baseUrl: 'https://memox-learning.vercel.app',
    routes: ['/ebooks', '/stories'],
    out: path.join('.verify-screen', 'cover-verify'),
    envFile: '.env.test.local',
    width: 1440,
    height: 900,
    expectedWidth: 600,
    expectedHeight: 840,
  }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--base-url') args.baseUrl = String(argv[++i]).replace(/\/+$/, '')
    else if (a === '--routes') {
      args.routes = String(argv[++i])
        .split(',')
        .map((r) => r.trim())
        .filter(Boolean)
    } else if (a === '--out') args.out = argv[++i]
    else if (a === '--env-file') args.envFile = argv[++i]
    else if (a === '--width') args.width = Number.parseInt(argv[++i], 10)
    else if (a === '--height') args.height = Number.parseInt(argv[++i], 10)
    else if (a === '--expected-width') args.expectedWidth = Number.parseInt(argv[++i], 10)
    else if (a === '--expected-height') args.expectedHeight = Number.parseInt(argv[++i], 10)
    else if (a === '--help' || a === '-h') args.help = true
    else throw new Error(`Unknown flag: ${a}`)
  }
  return args
}

async function waitImages(page) {
  await page.waitForFunction(
    () => {
      const imgs = Array.from(document.querySelectorAll('main img'))
      return imgs.length > 0 && imgs.every((img) => img.complete && img.naturalWidth > 0)
    },
    { timeout: 30000 },
  )
  return page.evaluate(() =>
    Array.from(document.querySelectorAll('main img')).map((img) => ({
      alt: img.alt,
      w: img.naturalWidth,
      h: img.naturalHeight,
      ok: img.complete && img.naturalWidth > 0,
    })),
  )
}

function slugifyRoute(route) {
  return route.replace(/^\/+/, '').replace(/[^a-zA-Z0-9]+/g, '-') || 'home'
}

export async function main(argv = process.argv.slice(2)) {
  const args = parseArgs(argv)
  if (args.help) {
    console.log(
      'Usage: node tools/cover-studio/verify_live.mjs [--base-url https://memox-learning.vercel.app] [--routes /ebooks,/stories] [--out .verify-screen/cover-verify] [--env-file .env.test.local]',
    )
    return 0
  }

  const outDir = path.resolve(REPO_ROOT, args.out)
  fs.mkdirSync(outDir, { recursive: true })
  const cred = loadEnvFile(path.resolve(REPO_ROOT, args.envFile))
  const email = cred.ADMIN_TEST_EMAIL || cred.TEST_USER_EMAIL
  const password = cred.ADMIN_TEST_PASSWORD || cred.TEST_USER_PASSWORD
  if (!email || !password) throw new Error('Missing credentials in env file')

  const require = createRequire(path.join(REPO_ROOT, 'apps', 'web', 'package.json'))
  const { chromium } = require('@playwright/test')
  const browser = await chromium.launch({ headless: true })
  try {
    const context = await browser.newContext({ viewport: { width: args.width, height: args.height } })
    const page = await context.newPage()

    const firstRoute = args.routes[0] || '/ebooks'
    await page.goto(`${args.baseUrl}/login?next=${encodeURIComponent(firstRoute)}`, { waitUntil: 'domcontentloaded' })
    await page.getByLabel('Email').click()
    await page.getByLabel('Email').fill(email)
    await page.getByRole('textbox', { name: 'Mật khẩu' }).click()
    await page.getByRole('textbox', { name: 'Mật khẩu' }).fill(password)
    await page.getByRole('button', { name: 'Đăng nhập' }).click()
    await page.waitForFunction(() => !window.location.pathname.startsWith('/login'), { timeout: 30000 })

    const report = []
    for (const route of args.routes) {
      await page.goto(`${args.baseUrl}${route}`, { waitUntil: 'domcontentloaded' })
      await page.waitForTimeout(1500)
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
      await page.waitForTimeout(1500)
      const imgs = await waitImages(page)
      await page.evaluate(() => window.scrollTo(0, 0))
      await page.waitForTimeout(400)
      const shotPath = path.join(outDir, `live-verify-${slugifyRoute(route)}.png`)
      await page.screenshot({ path: shotPath, fullPage: true })
      const mismatched = imgs.filter((i) => !i.ok || i.w !== args.expectedWidth || i.h !== args.expectedHeight)
      report.push({ route, count: imgs.length, mismatchedCount: mismatched.length, screenshot: shotPath, imgs })
      console.log(`LIVE ${route}: ${imgs.length} images (${mismatched.length} mismatched) -> ${shotPath}`)
    }
    const failed = report.some((r) => r.mismatchedCount > 0)
    if (failed) {
      console.error('Some images failed to load or did not match expected dimensions.')
      return 1
    }
    return 0
  } finally {
    await browser.close()
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main()
    .then((code) => process.exit(code))
    .catch((err) => {
      console.error(err)
      process.exit(1)
    })
}
