// Screenshot every page ([data-page-id], sticky bars hidden) of one published chapter for side-by-side scan comparison.
// Usage: node tools/ebook-pipeline/capture-pages.mjs --book N --chapters N [--base-url URL] [--out-dir DIR]
import fs from 'node:fs'
import path from 'node:path'
import {
  adminClient,
  assertOutsideRepo,
  baseUrlFromArgs,
  bookFromArgs,
  chaptersFromArgs,
  findBook,
  parseArgs,
  runMain,
  unitTag as tagOf,
} from './books.mjs'
import { launch, login, waitForImages } from './browser.mjs'
import { progressState, resetProgress } from './reset-progress.mjs'

runMain(async () => {
  const args = parseArgs(process.argv.slice(2), {
    known: ['book', 'chapters', 'base-url', 'out-dir'],
  })
  const book = bookFromArgs(args)
  const BASE = baseUrlFromArgs(args, book)
  const chapters = chaptersFromArgs(args, book.chapterCount)
  if (chapters.length !== 1) throw new Error('capture-pages.mjs takes exactly one chapter: --chapters N')
  const chapterNumber = chapters[0]
  const unitTag = tagOf(chapterNumber)
  const { sb, user, admin, require, projectRef } = await adminClient({ book, requireExplicitTarget: true })
  const bookRow = await findBook(sb, book)
  const { data: chapter, error: cErr } = await sb
    .from('ebook_chapters')
    .select('id, chapter_number, published_revision_id')
    .eq('ebook_id', bookRow.id)
    .eq('chapter_number', chapterNumber)
    .is('deleted_at', null)
    .single()
  if (cErr) throw cErr
  if (!chapter.published_revision_id) throw new Error(`Chapter ${chapterNumber} has no published_revision_id`)
  const { data: rev, error: revErr } = await sb.from('ebook_chapter_revisions').select('document_json').eq('id', chapter.published_revision_id).single()
  if (revErr) throw revErr
  const expectedPageIds = (rev.document_json?.pages ?? []).map((p) => p.pageId)
  if (expectedPageIds.length === 0) throw new Error(`Active revision ${chapter.published_revision_id} has zero pages`)

  const baseline = await progressState(sb, user.id, bookRow.id, { chapterId: chapter.id })
  if (!baseline.ok) {
    throw new Error(
      `Refusing capture-pages on dirty baseline for user ${user.id} / book ${bookRow.id} / chapter ${chapter.id}.`,
    )
  }

  const outDir = args['out-dir'] ? path.resolve(args['out-dir']) : path.join(book.gateDir, unitTag, 'app-pages')
  assertOutsideRepo(outDir, 'capture-pages --out-dir')
  fs.mkdirSync(outDir, { recursive: true })

  const { browser, page, pageErrors } = await launch(require)
  const out = []
  let imagesLoaded = false
  let reset = null
  let after = null
  let runError = null
  try {
    await login(page, BASE, admin, { expectedProjectRef: projectRef })
    await page.goto(`${BASE}/ebooks/${bookRow.id}/chapters/${chapter.id}`, { waitUntil: 'domcontentloaded', timeout: 30000 })
    await page.waitForSelector(`[data-book="${book.templateKey}"]`, { timeout: 30000 })
    await page.waitForTimeout(2500)
    imagesLoaded = await waitForImages(page)
    await page.evaluate(() => {
      for (const el of document.querySelectorAll('body *')) {
        const pos = getComputedStyle(el).position
        if ((pos === 'sticky' || pos === 'fixed') && !el.closest('[data-page-id]')) el.style.visibility = 'hidden'
      }
    })
    for (const el of await page.locator('[data-page-id]').all()) {
      const label = (await el.getAttribute('data-page-label')) ?? (await el.locator('[data-page-label]').first().getAttribute('data-page-label').catch(() => null))
      const id = await el.getAttribute('data-page-id')
      const file = path.join(outDir, `${id}.png`)
      await el.scrollIntoViewIfNeeded()
      await el.screenshot({ path: file })
      out.push({ id, label, file: path.basename(file) })
    }
    fs.writeFileSync(path.join(outDir, 'pages.json'), JSON.stringify(out, null, 2) + '\n')
  } catch (err) {
    runError = err
  } finally {
    await browser.close().catch(() => {})
    reset = await resetProgress(sb, user.id, bookRow.id, { chapterId: chapter.id })
    after = await progressState(sb, user.id, bookRow.id, { chapterId: chapter.id })
  }

  if (runError) throw runError

  const capturedIds = new Set(out.map((o) => o.id))
  const missingPages = expectedPageIds.filter((id) => !capturedIds.has(id))
  console.log(JSON.stringify(out.map((o) => [o.id, o.label])))
  console.log(JSON.stringify({ pages: out.length, expectedPages: expectedPageIds.length, missingPages, imagesLoaded, progressReset: reset, after }))
  if (pageErrors.length || !imagesLoaded || !reset?.ok || !after?.ok || out.length === 0 || missingPages.length > 0) {
    console.error('CAPTURE FAILED', JSON.stringify({ pageErrors, imagesLoaded, reset, after, pages: out.length, missingPages }))
    process.exit(1)
  }
})
