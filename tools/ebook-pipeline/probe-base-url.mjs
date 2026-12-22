// Diagnose a base URL: opens one chapter signed in, prints redacted console/HTTP diagnostics,
// enforces clean baseline + explicit backend target, resets & verifies test progress inside finally.
// Usage: node tools/ebook-pipeline/probe-base-url.mjs --book N --chapters N [--base-url URL]
import { adminClient, baseUrlFromArgs, bookFromArgs, chaptersFromArgs, findBook, parseArgs, runMain } from './books.mjs'
import { launch, login, redactText, sanitizeUrlForLog } from './browser.mjs'
import { progressState, resetProgress } from './reset-progress.mjs'

runMain(async () => {
  const args = parseArgs(process.argv.slice(2), { known: ['book', 'chapters', 'base-url'] })
  const book = bookFromArgs(args)
  const BASE = baseUrlFromArgs(args, book)
  const chapters = chaptersFromArgs(args, book.chapterCount)
  if (chapters.length !== 1) throw new Error('probe-base-url.mjs requires exactly one chapter: --chapters N')
  const [n] = chapters

  const { sb, user, admin, require, projectRef } = await adminClient({ book, requireExplicitTarget: true })
  const bookRow = await findBook(sb, book)
  const { data: ch, error: chErr } = await sb
    .from('ebook_chapters')
    .select('id, chapter_number')
    .eq('ebook_id', bookRow.id)
    .eq('chapter_number', n)
    .is('deleted_at', null)
    .single()
  if (chErr || !ch) throw new Error(`Chapter ${n} lookup failed: ${chErr?.message ?? 'not found'}`)

  const baseline = await progressState(sb, user.id, bookRow.id, { chapterId: ch.id })
  if (!baseline.ok) throw new Error(`Refusing probe on dirty test account baseline: ${JSON.stringify(baseline)}`)

  const { browser, page, pageErrors } = await launch(require)
  const events = []
  let selectorFound = false
  let imgs = { img: 0, broken: 0, placeholders: [] }
  let reset = null
  let after = null
  let runError = null
  try {
    page.on('console', (m) => {
      if (m.type() === 'error' || m.type() === 'warning') events.push(`console.${m.type()}: ${redactText(m.text()).slice(0, 300)}`)
    })
    page.on('requestfailed', (r) => events.push(`failed: ${sanitizeUrlForLog(r.url())} ${redactText(r.failure()?.errorText ?? '')}`))
    page.on('response', (r) => {
      if (r.status() >= 400) events.push(`http ${r.status()}: ${r.request().method()} ${sanitizeUrlForLog(r.url())}`)
    })
    await login(page, BASE, admin, { expectedProjectRef: projectRef })
    await page.goto(`${BASE}/ebooks/${bookRow.id}/chapters/${ch.id}`, { waitUntil: 'domcontentloaded', timeout: 30000 })
    selectorFound = await page
      .waitForSelector(`[data-book="${book.templateKey}"]`, { timeout: 30000 })
      .then(() => true)
      .catch((e) => {
        events.push(`no data-book: ${redactText(e.message).slice(0, 120)}`)
        return false
      })
    await page.waitForTimeout(4000)
    imgs = await page.evaluate(() => {
      const list = [...document.querySelectorAll('[data-book] img')]
      return {
        img: list.length,
        broken: list.filter((im) => !im.complete || im.naturalWidth === 0).length,
        placeholders: [...document.querySelectorAll('[data-book] [data-media-status], [data-book] [data-image-status]')]
          .map((e) => e.getAttribute('data-media-status') ?? e.getAttribute('data-image-status'))
          .slice(0, 10),
      }
    })
  } catch (err) {
    runError = err
  } finally {
    await browser.close().catch(() => {})
    reset = await resetProgress(sb, user.id, bookRow.id, { chapterId: ch.id })
    after = await progressState(sb, user.id, bookRow.id, { chapterId: ch.id })
    if (!reset.ok) events.push(`progress-reset-failed: ${JSON.stringify(reset)}`)
    if (!after.ok) events.push(`progress-after-dirty: ${JSON.stringify(after)}`)
  }

  console.log(
    JSON.stringify(
      { base: sanitizeUrlForLog(BASE), chapter: n, selectorFound, imgs, pageErrors, resetOk: Boolean(reset?.ok), cleanAfter: Boolean(after?.ok) },
      null,
      1,
    ),
  )
  if (events.length) console.log([...new Set(events)].slice(0, 40).join('\n'))
  if (runError) {
    if (!reset?.ok || !after?.ok) console.error('CLEANUP ALSO FAILED:', JSON.stringify({ reset, after }))
    throw runError
  }
  if (!selectorFound || pageErrors.length > 0 || imgs.broken > 0 || !reset?.ok || !after?.ok) {
    process.exit(1)
  }
})
