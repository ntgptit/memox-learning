// Measure exercise-match rows (overlap, text overflow, option alignment) at 1440/1024/768/640/360 px on published chapters.
// Usage: node tools/ebook-pipeline/measure-match-rows.mjs --book N | --books 3,4 [--chapters "1 2"] [--base-url URL]
//   env FONT_SCALE=1.2 (sets --eb-font-scale), SHOT_DIR=<dir> (block screenshots at 1440 and 768)
import path from 'node:path'
import { adminClient, baseUrlFromArgs, chaptersFromArgs, findBook, getBook, parseArgs, runMain } from './books.mjs'
import { launch, login } from './browser.mjs'
import { resetProgress } from './reset-progress.mjs'

runMain(async () => {
  const args = parseArgs(process.argv.slice(2))
  const list = String(args.books ?? args.book ?? '').split(',').filter(Boolean)
  if (list.length === 0) throw new Error('Usage: measure-match-rows.mjs --book N | --books 3,4 [--chapters ...] [--base-url URL]')
  const books = list.map((n) => getBook(n))
  const bases = [...new Set(books.map((b) => baseUrlFromArgs(args, b)))]
  if (bases.length > 1) throw new Error(`books ${list.join(',')} default to different base URLs (${bases.join(', ')}); pass --base-url or measure them separately`)
  const BASE = bases[0]
  const maxChapters = Math.max(...books.map((b) => b.chapterCount))
  const onlyChapters = chaptersFromArgs(args, maxChapters)
  const { sb, user, admin, require } = await adminClient()
  const targets = []
  const bookIds = []
  for (const book of books) {
    const row = await findBook(sb, book)
    bookIds.push(row.id)
    const { data: chs, error } = await sb
      .from('ebook_chapters')
      .select('id, chapter_number')
      .eq('ebook_id', row.id)
      .eq('is_visible', true)
      .is('deleted_at', null)
      .order('chapter_number')
    if (error) throw error
    for (const ch of chs) {
      if (onlyChapters.length && !onlyChapters.includes(ch.chapter_number)) continue
      targets.push({ slug: book.slug, chapter: ch.chapter_number, url: `${BASE}/ebooks/${row.id}/chapters/${ch.id}` })
    }
  }

  const { browser, page, pageErrors } = await launch(require)
  await login(page, BASE, admin)
  const out = []
  for (const t of targets) {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(t.url, { waitUntil: 'domcontentloaded', timeout: 30000 })
    await page.waitForSelector('[data-book]', { timeout: 30000 })
    await page.waitForTimeout(2000)
    if (process.env.FONT_SCALE) {
      await page.evaluate((v) => {
        for (const el of document.querySelectorAll('[data-ebook-root]')) el.style.setProperty('--eb-font-scale', v)
      }, process.env.FONT_SCALE)
      await page.waitForTimeout(300)
    }
    const rows = await page.locator('[data-match-row]').count()
    if (rows === 0) continue
    const res = { slug: t.slug, chapter: t.chapter, rows, bad: {} }
    for (const w of [1440, 1024, 768, 640, 360]) {
      await page.setViewportSize({ width: w, height: 900 })
      await page.waitForTimeout(400)
      const r = await page.evaluate(() => {
        const bad = []
        for (const row of document.querySelectorAll('[data-match-row]')) {
          const kids = [...row.children]
          if (kids.length < 2) continue
          const a = kids[0].getBoundingClientRect()
          const b = kids[1].getBoundingClientRect()
          const overlap = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))
          const label = kids[0].querySelector('span.text-pretty')
          const textOverflow = label ? Math.max(0, label.getBoundingClientRect().right - a.right) : 0
          const optOverflow = Math.max(0, b.right - row.getBoundingClientRect().right)
          if (overlap > 0 || textOverflow > 0 || optOverflow > 1) bad.push(`${label?.textContent?.slice(0, 12)}:${Math.round(overlap)}/${Math.round(textOverflow)}/${Math.round(optOverflow)}`)
        }
        return bad
      })
      if (r.length) res.bad[w] = r
      if (w >= 1024) {
        const align = await page.evaluate(() => {
          const found = []
          for (const blk of document.querySelectorAll('[data-block-kind="exercise-match"]')) {
            const rws = [...blk.querySelectorAll('[data-match-row]')].filter((row) => !row.querySelector('img') && row.children.length > 1)
            if (rws.length < 2) continue
            const xs = rws.map((row) => row.children[1].getBoundingClientRect().left)
            const before = rws.map((row) => row.children[1].querySelector('button')?.getBoundingClientRect().left ?? 0)
            for (const row of rws) {
              const badge = document.createElement('span')
              badge.setAttribute('data-test-badge', '')
              badge.className = 'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold leading-tight'
              badge.textContent = '✕ Chưa đúng'
              ;(row.children[0].querySelector('[data-numbered-row] > div') ?? row.children[0]).appendChild(badge)
            }
            const after = rws.map((row) => row.children[1].querySelector('button')?.getBoundingClientRect().left ?? 0)
            for (const b of blk.querySelectorAll('[data-test-badge]')) b.remove()
            found.push({ block: blk.getAttribute('data-block'), spread: Math.round(Math.max(...xs) - Math.min(...xs)), shift: Math.round(Math.max(...after.map((a, i) => Math.abs(a - before[i])))) })
          }
          return found
        })
        res.align = res.align ?? {}
        res.align[w] = align.filter((a) => a.spread > 1 || a.shift > 1)
      }
      if (process.env.SHOT_DIR && (w === 1440 || w === 768)) {
        const blk = page.locator('[data-block-kind="exercise-match"]').first()
        await blk.scrollIntoViewIfNeeded()
        await blk.screenshot({ path: path.join(process.env.SHOT_DIR, `${t.slug.slice(-6)}-c${t.chapter}-${w}.png`) })
      }
    }
    out.push(res)
  }
  await browser.close()
  const resets = []
  for (const id of bookIds) resets.push(await resetProgress(sb, user.id, id))
  for (const r of out) console.log(JSON.stringify(r))
  const bad = out.filter((r) => Object.keys(r.bad).length > 0 || Object.values(r.align ?? {}).some((a) => a.length > 0))
  if (bad.length || pageErrors.length || resets.some((r) => !r.ok)) {
    console.error('MATCH ROWS FAILED', JSON.stringify({ chapters: bad.map((r) => `${r.slug}#${r.chapter}`), pageErrors, resets }))
    process.exit(1)
  }
  console.log(`MATCH ROWS OK: ${out.length} chapter(s) with match rows`)
})
