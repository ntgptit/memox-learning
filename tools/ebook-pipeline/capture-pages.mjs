// Screenshot every page ([data-page-id], sticky bars hidden) of one published chapter for side-by-side scan comparison.
// Usage: node tools/ebook-pipeline/capture-pages.mjs --book N --chapters N [--base-url URL] [--out-dir DIR]
import fs from 'node:fs'
import path from 'node:path'
import { adminClient, baseUrlFromArgs, bookFromArgs, chaptersFromArgs, findBook, parseArgs, runMain, unitTag as tagOf } from './books.mjs'
import { launch, login, waitForImages } from './browser.mjs'
import { resetProgress } from './reset-progress.mjs'

runMain(async () => {
  const args = parseArgs(process.argv.slice(2))
  const book = bookFromArgs(args)
  const BASE = baseUrlFromArgs(args, book)
  const chapters = chaptersFromArgs(args, book.chapterCount)
  if (chapters.length !== 1) throw new Error('capture-pages.mjs takes exactly one chapter: --chapters N')
  const chapterNumber = chapters[0]
  const unitTag = tagOf(chapterNumber)
  const { sb, user, admin, require } = await adminClient()
  const bookRow = await findBook(sb, book)
  const { data: chapter, error: cErr } = await sb
    .from('ebook_chapters')
    .select('id, chapter_number')
    .eq('ebook_id', bookRow.id)
    .eq('chapter_number', chapterNumber)
    .is('deleted_at', null)
    .single()
  if (cErr) throw cErr
  const outDir = args['out-dir'] ? path.resolve(args['out-dir']) : path.join(book.gateDir, unitTag, 'app-pages')
  fs.mkdirSync(outDir, { recursive: true })

  const { browser, page, pageErrors } = await launch(require)
  await login(page, BASE, admin)
  await page.goto(`${BASE}/ebooks/${bookRow.id}/chapters/${chapter.id}`, { waitUntil: 'domcontentloaded', timeout: 30000 })
  await page.waitForSelector(`[data-book="${book.templateKey}"]`, { timeout: 30000 })
  await page.waitForTimeout(2500)
  const imagesLoaded = await waitForImages(page)
  await page.evaluate(() => {
    for (const el of document.querySelectorAll('body *')) {
      const pos = getComputedStyle(el).position
      if ((pos === 'sticky' || pos === 'fixed') && !el.closest('[data-page-id]')) el.style.visibility = 'hidden'
    }
  })
  const out = []
  for (const el of await page.locator('[data-page-id]').all()) {
    const label = (await el.getAttribute('data-page-label')) ?? (await el.locator('[data-page-label]').first().getAttribute('data-page-label').catch(() => null))
    const id = await el.getAttribute('data-page-id')
    const file = path.join(outDir, `${id}.png`)
    await el.scrollIntoViewIfNeeded()
    await el.screenshot({ path: file })
    out.push({ id, label, file: path.basename(file) })
  }
  fs.writeFileSync(path.join(outDir, 'pages.json'), JSON.stringify(out, null, 2) + '\n')
  await browser.close()
  const reset = await resetProgress(sb, user.id, bookRow.id)
  console.log(JSON.stringify(out.map((o) => [o.id, o.label])))
  console.log(JSON.stringify({ pages: out.length, imagesLoaded, progressReset: reset }))
  if (pageErrors.length || !imagesLoaded || !reset.ok || out.length === 0) {
    console.error('CAPTURE FAILED', JSON.stringify({ pageErrors, imagesLoaded, reset, pages: out.length }))
    process.exit(1)
  }
})
