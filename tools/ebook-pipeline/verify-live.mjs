// Live visual/media/layout check of published chapters (Gate 5B), signed in as a clean test account.
// Checks all 3 viewports (1440/768/360) for overflow, clipping, rowOverlap, and per-owner image health
// against active DB revisions; reconciles per-block cues & replays with multiplicity; cleans progress in finally.
// Usage: node tools/ebook-pipeline/verify-live.mjs --book N (--chapters "1 2" | --all-chapters) [--base-url URL] [--out-dir DIR] [--allow-missing cdX-track-NN[,...]]
import fs from 'node:fs'
import path from 'node:path'
import {
  DEFAULTS,
  adminClient,
  assertOutsideRepo,
  baseUrlFromArgs,
  bookFromArgs,
  chaptersFromArgs,
  findBook,
  parseArgs,
  runMain,
} from './books.mjs'
import { launch, login, waitForImages, waitForPlaying } from './browser.mjs'
import { progressState, resetProgress } from './reset-progress.mjs'
import { collectExpectedImageRefs } from './strict-schema-guard.mjs'
import { buildExpectedInventory, resolveButtonCue } from './interaction-cues.mjs'

runMain(async () => {
  const args = parseArgs(process.argv.slice(2), {
    known: ['book', 'chapters', 'base-url', 'out-dir', 'allow-missing'],
    boolean: ['all-chapters'],
  })
  const book = bookFromArgs(args)
  const BASE = baseUrlFromArgs(args, book)
  const allChapters = args['all-chapters'] === 'true'
  const onlyChapters = chaptersFromArgs(args, book.chapterCount)
  // B33: require explicit chapter selection (or explicit --all-chapters) — never silently run/reset the whole book!
  if (!allChapters && onlyChapters.length === 0) {
    throw new Error('verify-live.mjs requires explicit --chapters "1 2" (or pass --all-chapters intentionally)')
  }
  if (allChapters && onlyChapters.length > 0) {
    throw new Error('verify-live.mjs: cannot combine --chapters with --all-chapters')
  }
  const allowMissing = new Set(
    String(args['allow-missing'] ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter((x) => x && x !== 'true'),
  )
  const reportDir = args['out-dir'] ? path.resolve(args['out-dir']) : book.dir
  const shotDir = args['out-dir'] ? path.join(reportDir, 'shots') : path.join(book.dir, 'live-verify-shots')
  assertOutsideRepo(reportDir, 'verify-live --out-dir')
  assertOutsideRepo(shotDir, 'verify-live shots dir')

  const { sb, user, admin, require, projectRef } = await adminClient({ book, requireExplicitTarget: true })
  const bookRow = await findBook(sb, book)
  const { data: chapters, error: cErr } = await sb
    .from('ebook_chapters')
    .select('id, chapter_number, title, is_visible, published_revision_id')
    .eq('ebook_id', bookRow.id)
    .eq('is_visible', true)
    .is('deleted_at', null)
    .order('chapter_number')
  if (cErr) throw cErr
  const targets = allChapters ? chapters : chapters.filter((c) => onlyChapters.includes(c.chapter_number))
  const missing = allChapters ? [] : onlyChapters.filter((n) => !chapters.some((c) => c.chapter_number === n))
  if (targets.length === 0 || missing.length > 0) {
    console.error('LIVE VERIFY FAILED: requested chapter(s) not visible', JSON.stringify({ missing, visible: chapters.map((c) => c.chapter_number) }))
    process.exit(1)
  }

  const targetChapterIds = targets.map((c) => c.id)
  const baseline = await progressState(sb, user.id, bookRow.id, { chapterIds: targetChapterIds })
  if (!baseline.ok) {
    throw new Error(
      `Refusing live verify on dirty baseline for user ${user.id} / book ${bookRow.id}: ` +
        `activeAnswers=${baseline.activeAnswersCount}, dirtyChapters=${baseline.dirtyChapters?.length ?? 0}, dirtyBook=${baseline.dirtyBook?.length ?? 0}.`,
    )
  }

  const revIds = targets.map((c) => c.published_revision_id).filter(Boolean)
  if (revIds.length !== targets.length) {
    throw new Error('LIVE VERIFY FAILED: one or more visible chapters have no published_revision_id')
  }
  const { data: revRows, error: revErr } = await sb.from('ebook_chapter_revisions').select('id, document_json').in('id', revIds)
  if (revErr) throw revErr
  const docByRevId = new Map((revRows ?? []).map((r) => [r.id, r.document_json]))

  const { data: tracks, error: tErr } = await sb
    .from('ebook_audio_tracks')
    .select('chapter_id, track_key, media_asset_id')
    .eq('ebook_id', bookRow.id)
  if (tErr) throw tErr
  fs.mkdirSync(shotDir, { recursive: true })

  const { browser, page, pageErrors } = await launch(require, { audio: true })
  const report = { base: BASE, book: book.number, bookId: bookRow.id, chapters: [], failures: [] }
  let runError = null
  try {
    await login(page, BASE, admin, { expectedProjectRef: projectRef })

    const measure = () =>
      page.evaluate(() => {
        const root = document.querySelector('[data-book]')
        const imgs = [...(root ?? document).querySelectorAll('img')]
        const broken = imgs.filter((im) => im.complete && im.naturalWidth === 0).map((im) => im.alt || im.src.slice(0, 80))
        const notLoaded = imgs.filter((im) => !im.complete).map((im) => im.alt || im.src.slice(0, 80))
        const imgsByBlock = {}
        for (const im of imgs) {
          const bid = im.closest('[data-block]')?.getAttribute('data-block') ?? '__root__'
          imgsByBlock[bid] = (imgsByBlock[bid] ?? 0) + 1
        }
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
          const overlap =
            Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) *
            Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))
          let textOverflow = 0
          for (const t of kids[0].querySelectorAll('span, p')) textOverflow = Math.max(textOverflow, t.getBoundingClientRect().right - a.right)
          if (overlap > 0 || textOverflow > 1) {
            rowOverlap.push(`${(kids[0].textContent ?? '').trim().slice(0, 20)} overlap=${Math.round(overlap)} text=${Math.round(textOverflow)}`)
          }
        }
        return {
          rowOverlap: rowOverlap.slice(0, 5),
          template: root?.getAttribute('data-book') ?? null,
          overflowX: document.documentElement.scrollWidth - window.innerWidth,
          imgs: imgs.length,
          imgsByBlock,
          broken,
          notLoaded,
          unsupported: document.querySelectorAll('[data-ebook-unsupported-block], [data-unsupported-block]').length,
          fallbacks: [...document.querySelectorAll('*')].filter((el) => el.textContent?.trim() === 'Chế độ đọc dự phòng').length,
          clipped: clipped.slice(0, 5),
          audioButtons: document.querySelectorAll('[data-audio-status]').length,
        }
      })

    const missingOwnersFor = (expectedMedia, snap) => {
      const missingOwners = []
      for (const [bid, refs] of expectedMedia.byBlock.entries()) {
        const renderedCount = snap.imgsByBlock[bid] ?? 0
        if (renderedCount < refs.length) {
          missingOwners.push({ blockId: bid, expected: refs.length, rendered: renderedCount })
        }
      }
      return missingOwners
    }

    for (const ch of targets) {
      const doc = docByRevId.get(ch.published_revision_id)
      if (!doc) throw new Error(`Missing document_json for revision ${ch.published_revision_id}`)
      const expectedMedia = collectExpectedImageRefs(doc)
      const inventory = buildExpectedInventory(doc)

      const url = `${BASE}/ebooks/${bookRow.id}/chapters/${ch.id}`
      const tag = `u${String(ch.chapter_number).padStart(2, '0')}`
      await page.setViewportSize({ width: 1440, height: 900 })
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 })
      await page.waitForSelector(`[data-book="${book.templateKey}"]`, { timeout: 30000 })
      await page.waitForTimeout(2000)
      const wideImgsOk = await waitForImages(page)
      await page.evaluate(() => window.scrollTo(0, 0))
      let wide = await measure()
      if (expectedMedia.total > 0 && wide.imgs < expectedMedia.total) {
        await page.waitForTimeout(3000)
        await waitForImages(page)
        await page.evaluate(() => window.scrollTo(0, 0))
        wide = await measure()
      }
      await page.screenshot({ path: path.join(shotDir, `${tag}-1440.png`), fullPage: true })

      // Resolve audio controls by exact (blockId, cueIndexInBlock, expectedReplayOf) with multiplicity (B36, R6).
      const audio = []
      const blockSeen = new Map()
      for (const btn of await page.locator('[data-audio-status]').all()) {
        const meta = await btn.evaluate((el) => ({
          label: el.getAttribute('aria-label') ?? '',
          hostBlockId: el.closest('[data-block]')?.getAttribute('data-block') ?? null,
          replayOfAttr: el.closest('[data-replay-of]')?.getAttribute('data-replay-of') ?? null,
        }))
        const idx = meta.hostBlockId ? (blockSeen.get(meta.hostBlockId) ?? 0) : 0
        if (meta.hostBlockId) blockSeen.set(meta.hostBlockId, idx + 1)
        const info = resolveButtonCue({
          blocks: inventory.blocks,
          cueEntries: inventory.cueEntries,
          hostBlockId: meta.hostBlockId,
          cueIndexInBlock: idx,
          label: meta.label,
        })
        await btn.scrollIntoViewIfNeeded()
        const prevAudioCount = await page.evaluate(() => (Array.isArray(window.__ebAudio) ? window.__ebAudio.length : 0))
        await btn.click()
        const status = await waitForPlaying(page, btn, { prevAudioCount })
        audio.push({
          blockId: meta.hostBlockId,
          cueIndexInBlock: idx,
          trackKey: info.cue?.trackKey ?? null,
          cueId: info.cue?.cueId ?? null,
          expectedReplayOf: info.expectedReplayOf ?? null,
          domReplayOf: meta.replayOfAttr,
          label: meta.label,
          status,
        })
        const liveStatus = (await btn.getAttribute('data-audio-status')) ?? 'idle'
        if (liveStatus === 'playing' || liveStatus === 'loading') await btn.click()
        await page.waitForTimeout(300)
      }

      await page.setViewportSize({ width: 768, height: 900 })
      await page.waitForTimeout(600)
      const tabletImgsOk = await waitForImages(page)
      const tablet = await measure()

      await page.setViewportSize({ width: 360, height: 800 })
      await page.waitForTimeout(600)
      const narrowImgsOk = await waitForImages(page)
      const narrow = await measure()
      await page.screenshot({ path: path.join(shotDir, `${tag}-360.png`), fullPage: true })

      // B35: reconcile complete expected image owners at ALL THREE widths (1440, 768, 360)!
      const missingImageOwners = {
        w1440: missingOwnersFor(expectedMedia, wide),
        w768: missingOwnersFor(expectedMedia, tablet),
        w360: missingOwnersFor(expectedMedia, narrow),
      }

      // B36: reconcile EVERY expected cue/replay owner with multiplicity (no Set collapse hiding missing segments/replays!).
      const slotFor = (key) =>
        (tracks ?? []).find((t) => t.track_key === key && t.chapter_id === ch.id) ??
        (tracks ?? []).find((t) => t.track_key === key && t.chapter_id === null) ??
        null

      const expectedCueDescriptors = inventory.expectedCues.map((e) => ({
        sig: `${e.blockId}#${e.cueIndexInBlock}#${e.replayOf ?? ''}#${e.cue.trackKey}`,
        blockId: e.blockId,
        cueIndexInBlock: e.cueIndexInBlock,
        replayOf: e.replayOf ?? null,
        trackKey: e.cue.trackKey,
      }))
      const leftOut = [...new Set(expectedCueDescriptors.filter((d) => allowMissing.has(d.trackKey) && !slotFor(d.trackKey)?.media_asset_id).map((d) => d.trackKey))]
      const requiredDescriptors = expectedCueDescriptors.filter((d) => !leftOut.includes(d.trackKey))
      const unattachedTrackKeys = [...new Set(requiredDescriptors.filter((d) => !slotFor(d.trackKey)?.media_asset_id).map((d) => d.trackKey))]

      const playedSigs = new Set(
        audio
          .filter((a) => a.status === 'playing' && a.trackKey && (a.expectedReplayOf ?? null) === a.domReplayOf)
          .map((a) => `${a.blockId}#${a.cueIndexInBlock}#${a.expectedReplayOf ?? ''}#${a.trackKey}`),
      )
      const unplayedCues = requiredDescriptors.filter((d) => !playedSigs.has(d.sig)).map((d) => d.sig)
      const unresolvedAudioButtons = audio.filter((a) => !a.trackKey)
      const badReplayButtons = audio.filter((a) => (a.expectedReplayOf ?? null) !== a.domReplayOf)
      const failedAudioButtons = audio.filter((a) => a.status !== 'playing' && (!a.trackKey || !leftOut.includes(a.trackKey)))

      const row = {
        chapter: ch.chapter_number,
        title: ch.title,
        revisionId: ch.published_revision_id,
        template: wide.template,
        imgs1440: wide.imgs,
        imgs768: tablet.imgs,
        imgs360: narrow.imgs,
        expectImages: expectedMedia.total,
        missingImageOwners,
        imagesOk: { w1440: wideImgsOk, w768: tabletImgsOk, w360: narrowImgsOk },
        broken: { w1440: wide.broken, w768: tablet.broken, w360: narrow.broken },
        notLoaded: { w1440: wide.notLoaded, w768: tablet.notLoaded, w360: narrow.notLoaded },
        overflow: { w1440: wide.overflowX, w768: tablet.overflowX, w360: narrow.overflowX },
        clipped: { w1440: wide.clipped, w768: tablet.clipped, w360: narrow.clipped },
        rowOverlap: { w1440: wide.rowOverlap, w768: tablet.rowOverlap, w360: narrow.rowOverlap },
        unsupported: wide.unsupported,
        fallbacks: wide.fallbacks,
        expectedCueCount: expectedCueDescriptors.length,
        tracksLeftOut: leftOut,
        unattachedTrackKeys,
        unplayedCues,
        unresolvedAudioButtonsCount: unresolvedAudioButtons.length,
        badReplayButtonsCount: badReplayButtons.length,
        audio,
      }
      report.chapters.push(row)
      const bad =
        row.template !== book.templateKey ||
        !wideImgsOk ||
        !tabletImgsOk ||
        !narrowImgsOk ||
        missingImageOwners.w1440.length > 0 ||
        missingImageOwners.w768.length > 0 ||
        missingImageOwners.w360.length > 0 ||
        wide.broken.length > 0 ||
        tablet.broken.length > 0 ||
        narrow.broken.length > 0 ||
        wide.notLoaded.length > 0 ||
        tablet.notLoaded.length > 0 ||
        narrow.notLoaded.length > 0 ||
        wide.overflowX > 0 ||
        tablet.overflowX > 0 ||
        narrow.overflowX > 0 ||
        wide.clipped.length > 0 ||
        tablet.clipped.length > 0 ||
        narrow.clipped.length > 0 ||
        wide.rowOverlap.length > 0 ||
        tablet.rowOverlap.length > 0 ||
        narrow.rowOverlap.length > 0 ||
        wide.unsupported > 0 ||
        wide.fallbacks > 0 ||
        unattachedTrackKeys.length > 0 ||
        unplayedCues.length > 0 ||
        unresolvedAudioButtons.length > 0 ||
        badReplayButtons.length > 0 ||
        failedAudioButtons.length > 0
      if (bad) report.failures.push(row)
      console.log(JSON.stringify(row))
    }
  } catch (err) {
    runError = err
  } finally {
    await browser.close().catch(() => {})
    report.progressReset = await resetProgress(sb, user.id, bookRow.id, { chapterIds: targetChapterIds })
    report.progressAfterReset = await progressState(sb, user.id, bookRow.id, { chapterIds: targetChapterIds })
    report.pageErrors = pageErrors
    fs.mkdirSync(reportDir, { recursive: true })
    fs.writeFileSync(path.join(reportDir, 'live-verify-report.json'), JSON.stringify(report, null, 2) + '\n', 'utf8')
  }

  if (runError) throw runError

  if (pageErrors.length || report.failures.length || !report.progressReset?.ok || !report.progressAfterReset?.ok) {
    console.error(
      'LIVE VERIFY FAILED',
      JSON.stringify({
        pageErrors,
        failures: report.failures.map((f) => f.chapter),
        progressReset: report.progressReset,
        progressAfterReset: report.progressAfterReset,
      }),
    )
    process.exit(1)
  }
  console.log(`LIVE VERIFY PASSED: book ${book.number}, ${report.chapters.length} chapter(s), base ${BASE}, cue wait ${DEFAULTS.cueWaitMs} ms`)
})
