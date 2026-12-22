// Diagnose a base URL: opens one chapter signed in and prints console errors, failed requests and non-2xx responses.
// Usage: node tools/ebook-pipeline/probe-base-url.mjs --book N --chapters N [--base-url URL]
import { adminClient, baseUrlFromArgs, bookFromArgs, chaptersFromArgs, findBook, parseArgs, runMain } from './books.mjs'
import { launch, login } from './browser.mjs'

runMain(async () => {
  const args = parseArgs(process.argv.slice(2))
  const book = bookFromArgs(args)
  const BASE = baseUrlFromArgs(args, book)
  const [n] = chaptersFromArgs(args, book.chapterCount)
  const { sb, admin, require } = await adminClient()
  const bookRow = await findBook(sb, book)
  const { data: ch } = await sb.from('ebook_chapters').select('id').eq('ebook_id', bookRow.id).eq('chapter_number', n).is('deleted_at', null).single()
  const { browser, page } = await launch(require)
  const events = []
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') events.push(`console.${m.type()}: ${m.text().slice(0, 300)}`)
  })
  page.on('requestfailed', (r) => events.push(`failed: ${r.url().slice(0, 160)} ${r.failure()?.errorText}`))
  page.on('response', (r) => {
    if (r.status() >= 400) events.push(`http ${r.status()}: ${r.request().method()} ${r.url().slice(0, 160)}`)
  })
  await login(page, BASE, admin)
  await page.goto(`${BASE}/ebooks/${bookRow.id}/chapters/${ch.id}`, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector(`[data-book="${book.templateKey}"]`, { timeout: 30000 }).catch((e) => events.push(`no data-book: ${e.message.slice(0, 120)}`))
  await page.waitForTimeout(8000)
  const imgs = await page.evaluate(() => ({
    img: document.querySelectorAll('[data-book] img').length,
    placeholders: [...document.querySelectorAll('[data-book] [data-media-status], [data-book] [data-image-status]')]
      .map((e) => e.getAttribute('data-media-status') ?? e.getAttribute('data-image-status'))
      .slice(0, 10),
  }))
  console.log(JSON.stringify({ base: BASE, imgs }, null, 1))
  console.log([...new Set(events)].slice(0, 40).join('\n'))
  await browser.close()
})
