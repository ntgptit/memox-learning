// Live visual/media/layout check of published chapters (Gate 5B), signed in as the test account.
// Usage: node tools/ebook-pipeline/verify-live.mjs --book N [--chapters "1 2"] [--base-url URL] [--out-dir DIR] [--allow-missing cdX-track-NN[,...]]
import fs from 'node:fs'
import path from 'node:path'
import { DEFAULTS, adminClient, baseUrlFromArgs, bookFromArgs, chaptersFromArgs, findBook, parseArgs, runMain } from './books.mjs'
import { launch, login, waitForImages, waitForPlaying } from './browser.mjs'
import { resetProgress } from './reset-progress.mjs'

runMain(async () => {
  const args = parseArgs(process.argv.slice(2))
  const book = bookFromArgs(args)
  const BASE = baseUrlFromArgs(args, book)
  const onlyChapters = chaptersFromArgs(args, book.chapterCount)
  const allowMissing = new Set(String(args['allow-missing'] ?? '').split(',').filter((x) => x && x !== 'true'))
  const reportDir = args['out-dir'] ? path.resolve(args['out-dir']) : book.dir
  const shotDir = args['out-dir'] ? path.join(reportDir, 'shots') : path.join(book.dir, 'live-verify-shots')

  const { sb, user, admin, require } = await adminClient()
  const bookRow = await findBook(sb, book)
  const { data: chapters, error: cErr } = await sb
    .from('ebook_chapters')
    .select('id, chapter_number, title, is_visible')
    .eq('ebook_id', bookRow.id)
    .eq('is_visible', true)
    .is('deleted_at', null)
    .order('chapter_number')
  if (cErr) throw cErr
  const targets = onlyChapters.length ? chapters.filter((c) => onlyChapters.includes(c.chapter_number)) : chapters
  const missing = onlyChapters.filter((n) => !chapters.some((c) => c.chapter_number === n))
  if (targets.length === 0 || missing.length > 0) {
    console.error('LIVE VERIFY FAILED: requested chapter(s) not visible', JSON.stringify({ missing, visible: chapters.map((c) => c.chapter_number) }))
    process.exit(1)
  }
  const { data: tracks, error: tErr } = await sb.from('ebook_audio_tracks').select('chapter_id, track_key, media_asset_id').eq('ebook_id', bookRow.id)
  if (tErr) throw tErr
  fs.mkdirSync(shotDir, { recursive: true })

  const { browser, page, pageErrors } = await launch(require)
  await login(page, BASE, admin)

  const measure = () =>
    page.evaluate(() => {
      const root = document.querySelector('[data-book]')
      const imgs = [...(root ?? document).querySelectorAll('img')]
      const broken = imgs.filter((im) => im.complete && im.naturalWidth === 0).map((im) => im.alt || im.src.slice(0, 80))
      const notLoaded = imgs.filter((im) => !im.complete).map((im) => im.alt || im.src.slice(0, 80))
      const clipped = []
      for (const el of (root ?? document).querySelectorAll('*')) {
        const cs = getComputedStyle(el)
        if (!['hidden', 'clip'].includes(cs.overflowX) || el.clientWidth === 0) continue
        if (el.closest('.sr-only')) continue
        const box = el.getBoundingClientRect()
        for (const child of el.querySelectorAll('*')) {
          const r = child.getBoundingClientRect()
          if (r.width === 0 || r.height === 0) continue
          if (child.closest('.sr-only')) continue
          if (getComputedStyle(child).position === 'absolute' || getComputedStyle(child).position === 'fixed') continue
          if (r.right > box.right + 1 || r.left < box.left - 1) {
            clipped.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} > ${(child.textContent ?? '').trim().slice(0, 30)}`)
            break
          }
        }
      }
      const rowOverlap = []
      for (const row of (root ?? document).querySelectorAll('[data-match-row], [data-choice-layout="binary-compact"]')) {
        const kids = [...row.children]
        if (kids.length < 2) continue
        const a = kids[0].getBoundingClientRect()
        const b = kids[1].getBoundingClientRect()
        const overlap = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))
        let textOverflow = 0
        for (const t of kids[0].querySelectorAll('span, p')) textOverflow = Math.max(textOverflow, t.getBoundingClientRect().right - a.right)
        if (overlap > 0 || textOverflow > 1) rowOverlap.push(`${(kids[0].textContent ?? '').trim().slice(0, 20)} overlap=${Math.round(overlap)} text=${Math.round(textOverflow)}`)
      }
      return {
        rowOverlap: rowOverlap.slice(0, 5),
        template: root?.getAttribute('data-book') ?? null,
        overflowX: document.documentElement.scrollWidth - window.innerWidth,
        imgs: imgs.length,
        broken,
        notLoaded,
        unsupported: document.querySelectorAll('[data-ebook-unsupported-block], [data-unsupported-block]').length,
        fallbacks: [...document.querySelectorAll('*')].filter((el) => el.textContent?.trim() === 'Chế độ đọc dự phòng').length,
        clipped: clipped.slice(0, 5),
        audioButtons: document.querySelectorAll('[data-audio-status]').length,
      }
    })

  const report = { base: BASE, book: book.number, bookId: bookRow.id, chapters: [], failures: [] }
  for (const ch of targets) {
    const url = `${BASE}/ebooks/${bookRow.id}/chapters/${ch.id}`
    const tag = `u${String(ch.chapter_number).padStart(2, '0')}`
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 })
    await page.waitForSelector(`[data-book="${book.templateKey}"]`, { timeout: 30000 })
    await page.waitForTimeout(2000)
    await waitForImages(page)
    await page.evaluate(() => window.scrollTo(0, 0))
    const nn = String(ch.chapter_number).padStart(2, '0')
    const docFile = path.join(book.dir, `unit-${nn}`, `unit-${nn}.document.json`)
    const expectImages = fs.existsSync(docFile) ? (fs.readFileSync(docFile, 'utf8').match(/"assetId"\s*:\s*"[^"]+"/g) ?? []).length : null
    let wide = await measure()
    if (expectImages && wide.imgs === 0) {
      await page.waitForTimeout(3000)
      await waitForImages(page)
      await page.evaluate(() => window.scrollTo(0, 0))
      wide = await measure()
    }
    await page.screenshot({ path: path.join(shotDir, `${tag}-1440.png`), fullPage: true })

    const audio = []
    for (const btn of await page.locator('[data-audio-status]').all()) {
      const label = (await btn.getAttribute('aria-label')) ?? ''
      if (audio.some((a) => a.label === label)) continue
      await btn.scrollIntoViewIfNeeded()
      await btn.click()
      const status = await waitForPlaying(page, btn)
      audio.push({ label, status })
      if (status === 'playing') await btn.click()
      await page.waitForTimeout(300)
    }

    await page.setViewportSize({ width: 768, height: 900 })
    await page.waitForTimeout(600)
    const tablet = await measure()
    await page.setViewportSize({ width: 360, height: 800 })
    await page.waitForTimeout(600)
    const narrow = await measure()
    await page.screenshot({ path: path.join(shotDir, `${tag}-360.png`), fullPage: true })

    const chAll = tracks.filter((t) => t.chapter_id === ch.id)
    const leftOut = chAll.filter((t) => allowMissing.has(t.track_key) && !t.media_asset_id).map((t) => t.track_key)
    const chTracks = chAll.filter((t) => !leftOut.includes(t.track_key))
    const leftOutLabels = leftOut.map((k) => k.replace(/^cd(\d)-track-(\d+)$/, 'CD$1 TRACK $2'))
    const row = {
      chapter: ch.chapter_number,
      title: ch.title,
      template: wide.template,
      imgs: wide.imgs,
      expectImages,
      broken: wide.broken,
      notLoadedAfter20s: wide.notLoaded,
      overflow1440: wide.overflowX,
      overflow360: narrow.overflowX,
      clipped1440: wide.clipped,
      clipped360: narrow.clipped,
      rowOverlap1440: wide.rowOverlap,
      rowOverlap768: tablet.rowOverlap,
      rowOverlap360: narrow.rowOverlap,
      overflow768: tablet.overflowX,
      unsupported: wide.unsupported,
      fallbacks: wide.fallbacks,
      tracksInDb: chTracks.length,
      tracksLeftOut: leftOut,
      tracksAttached: chTracks.filter((t) => t.media_asset_id).length,
      audio,
    }
    report.chapters.push(row)
    const bad =
      row.template !== book.templateKey ||
      (row.expectImages > 0 && row.imgs === 0) ||
      row.broken.length > 0 ||
      row.notLoadedAfter20s.length > 0 ||
      row.overflow1440 > 0 ||
      row.overflow360 > 0 ||
      row.overflow768 > 0 ||
      row.clipped1440.length > 0 ||
      row.clipped360.length > 0 ||
      row.rowOverlap1440.length > 0 ||
      row.rowOverlap360.length > 0 ||
      row.rowOverlap768.length > 0 ||
      row.unsupported > 0 ||
      row.fallbacks > 0 ||
      row.tracksAttached !== row.tracksInDb ||
      audio.length < row.tracksInDb ||
      audio.some((a) => a.status !== 'playing' && !leftOutLabels.some((l) => a.label.includes(l)))
    if (bad) report.failures.push(row)
    console.log(JSON.stringify(row))
  }
  await browser.close()

  report.progressReset = await resetProgress(sb, user.id, bookRow.id, { minRows: 1 })
  report.pageErrors = pageErrors
  fs.mkdirSync(reportDir, { recursive: true })
  fs.writeFileSync(path.join(reportDir, 'live-verify-report.json'), JSON.stringify(report, null, 2) + '\n', 'utf8')
  if (pageErrors.length || report.failures.length || !report.progressReset.ok) {
    console.error('LIVE VERIFY FAILED', JSON.stringify({ pageErrors, failures: report.failures.map((f) => f.chapter), progressReset: report.progressReset }))
    process.exit(1)
  }
  console.log(`LIVE VERIFY PASSED: book ${book.number}, ${report.chapters.length} chapter(s), base ${BASE}, cue wait ${DEFAULTS.cueWaitMs} ms`)
})
