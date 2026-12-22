// Interaction check of one published chapter (Gate 5B): offline audio fallback, cue bounds,
// one graded try (right/wrong/open/ungraded/autosave) per exercise kind, and full state reset.
// Usage: node tools/ebook-pipeline/verify-interactions.mjs --book N --chapters N [--base-url URL] [--out-dir DIR] [--allow-missing cdX-track-NN[,...]]
import fs from 'node:fs'
import path from 'node:path'
import { DEFAULTS, adminClient, baseUrlFromArgs, bookFromArgs, chaptersFromArgs, findBook, parseArgs, readJson, readTrackMap, runMain, unitTag as tagOf } from './books.mjs'
import { launch, login, waitForPlaying } from './browser.mjs'
import { progressState, resetProgress } from './reset-progress.mjs'
import { collectCues, gradePlanOf, indexBlocks, resolveButtonCue, sampleText } from './interaction-cues.mjs'

runMain(async () => {
  const args = parseArgs(process.argv.slice(2))
  const book = bookFromArgs(args)
  const BASE = baseUrlFromArgs(args, book)
  const onlyChapters = chaptersFromArgs(args, book.chapterCount)
  const allowMissingLabels = String(args['allow-missing'] ?? '')
    .split(',')
    .filter((x) => x && x !== 'true')
    .map((k) => k.replace(/^cd(\d)-track-(\d+)$/, 'CD$1 TRACK $2'))
  const leftOut = (label) => allowMissingLabels.some((l) => label.includes(l))
  if (onlyChapters.length > 1) throw new Error('verify-interactions.mjs checks one chapter per run: pass --chapters <n> once per chapter (gate-chapter.sh loops)')
  const chapterNumber = onlyChapters[0] ?? 1
  const unitTag = tagOf(chapterNumber)
  const shortTag = unitTag.replace('unit-', 'u')
  const reportDir = args['out-dir'] ? path.resolve(args['out-dir']) : book.dir
  const shotDir = args['out-dir'] ? path.join(reportDir, 'shots') : path.join(book.dir, 'live-verify-shots')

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
  const doc = readJson(path.join(book.dir, unitTag, `${unitTag}.document.json`))
  const durByKey = Object.fromEntries(readTrackMap(book).tracks.map((t) => [t.trackKey, t.dur_ms]))
  const cues = collectCues(doc)
  const blocks = indexBlocks(doc)
  const cueOf = async (btn, label) => {
    const hostBlockId = await btn.evaluate((el) => el.closest('[data-block]')?.getAttribute('data-block') ?? null)
    return resolveButtonCue({ blocks, cues, hostBlockId, label })
  }
  const url = `${BASE}/ebooks/${bookRow.id}/chapters/${chapter.id}`
  const cueKey = (c) => `${c.trackKey}:${c.startMs ?? ''}:${c.endMs ?? ''}:${c.transcriptFallback}`
  for (const c of cues) {
    const same = cues.filter((d) => (d.label ?? '') === (c.label ?? ''))
    if (new Set(same.map(cueKey)).size > 1) {
      throw new Error(`cue label "${c.label}" is shared by cues with different bounds or fallback text; this script matches buttons to cues by label`)
    }
  }

  const answerRows = async () => {
    const { data, error } = await sb
      .from('user_ebook_answers')
      .select('block_id, item_id, is_checked, answer_json')
      .eq('user_id', user.id)
      .eq('chapter_id', chapter.id)
      .is('deleted_at', null)
    if (error) throw error
    return data
  }
  const rowKey = (r) => `${r.block_id}|${r.item_id}|${r.is_checked}|${JSON.stringify(r.answer_json)}`
  const answersBefore = await answerRows()
  fs.mkdirSync(shotDir, { recursive: true })

  const { browser, context, page, pageErrors } = await launch(require, { audio: true })
  await login(page, BASE, admin)

  const openChapter = async () => {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 })
    await page.waitForSelector(`[data-book="${book.templateKey}"]`, { timeout: 30000 })
    await page.waitForTimeout(2500)
  }
  const report = { base: BASE, book: book.number, chapter: chapterNumber, offline: [], cues: [], grading: [], preCleared: [], audioLeftOut: [], failures: [] }

  await openChapter()
  await context.setOffline(true)
  let lastOfflineCue = null
  for (const btn of await page.locator('[data-audio-status]').all()) {
    const label = (await btn.getAttribute('aria-label')) ?? ''
    if (leftOut(label)) {
      if (!report.audioLeftOut.includes(label)) report.audioLeftOut.push(label)
      continue
    }
    await btn.scrollIntoViewIfNeeded()
    const fallback = btn.locator('xpath=following-sibling::span[1]')
    const before = await fallback.count()
    const toastLocator = page.getByText('Đang ngoại tuyến nên chưa phát được âm thanh này.')
    let toastCleared = false
    for (let i = 0; i < 60 && !toastCleared; i++) {
      toastCleared = !(await toastLocator.first().isVisible().catch(() => false))
      if (!toastCleared) await page.waitForTimeout(250)
    }
    await btn.click()
    let fallbackText = ''
    for (let i = 0; i < 40 && !fallbackText; i++) {
      await page.waitForTimeout(250)
      if ((await fallback.count()) > 0) fallbackText = ((await fallback.first().textContent()) ?? '').trim()
    }
    const status = (await btn.getAttribute('data-audio-status')) ?? 'idle'
    const toast = toastCleared && (await toastLocator.first().isVisible().catch(() => false))
    const { cue, replayOf } = await cueOf(btn, label)
    const fallbackMatches = Boolean(cue) && fallbackText === cue.transcriptFallback.trim()
    const domReplayOf = await btn.evaluate((el) => el.closest('[data-replay-of]')?.getAttribute('data-replay-of') ?? null)
    const sharedFallback = replayOf !== undefined && cue !== null && lastOfflineCue !== null && (lastOfflineCue.cueId ?? cueKey(lastOfflineCue)) === (cue.cueId ?? cueKey(cue))
    const row = { label, ...(replayOf === undefined ? {} : { replayOf, domReplayOf, sharedFallback }), trackKey: cue?.trackKey ?? null, status, toast, fallbackBefore: before, fallbackChars: fallbackText.length, fallbackMatches }
    report.offline.push(row)
    lastOfflineCue = cue
    if ((replayOf ?? null) !== domReplayOf) report.failures.push({ check: 'replay-target', ...row })
    if (status === 'playing') {
      await btn.click()
      report.failures.push({ check: 'offline-played', ...row })
    } else if ((before !== 0 && !sharedFallback) || !fallbackMatches || !toast) report.failures.push({ check: 'offline', ...row })
    await page.waitForTimeout(400)
  }
  const readable = await page.locator('[data-book] [data-page-id]').count()
  report.offlinePagesStillRendered = readable
  if (readable === 0) report.failures.push({ check: 'offline-pages', readable })
  await page.screenshot({ path: path.join(shotDir, `${shortTag}-offline.png`), fullPage: false })
  await context.setOffline(false)

  await openChapter()
  for (const btn of await page.locator('[data-audio-status]').all()) {
    const label = (await btn.getAttribute('aria-label')) ?? ''
    if (leftOut(label)) {
      if (!report.audioLeftOut.includes(label)) report.audioLeftOut.push(label)
      continue
    }
    await btn.scrollIntoViewIfNeeded()
    const before = await page.evaluate(() => window.__ebAudio.length)
    await btn.click()
    const status = await waitForPlaying(page, btn)
    await page.waitForTimeout(1500)
    const media = await page.evaluate((idx) => {
      const rec = window.__ebAudio[window.__ebAudio.length - 1]
      if (!rec || window.__ebAudio.length <= idx) return null
      return { startAt: rec.startAt, currentTime: rec.el.currentTime, duration: rec.el.duration, paused: rec.el.paused }
    }, before)
    const { cue, replayOf } = await cueOf(btn, label)
    const expectStart = cue?.startMs !== undefined ? cue.startMs / 1000 : 0
    const expectEnd = cue?.endMs !== undefined ? cue.endMs / 1000 : cue ? durByKey[cue.trackKey] / 1000 : null
    const row = { label, ...(replayOf === undefined ? {} : { replayOf }), trackKey: cue?.trackKey ?? null, status, media, expectStart, expectEnd }
    const ok =
      status === 'playing' &&
      media !== null &&
      Math.abs(media.startAt - expectStart) < 0.5 &&
      media.currentTime > expectStart &&
      (cue?.endMs !== undefined || (expectEnd !== null && Math.abs(media.duration - expectEnd) < 1))
    if (ok && cue?.endMs !== undefined) {
      const endCheck = await page.evaluate(async (endSec) => {
        const rec = window.__ebAudio[window.__ebAudio.length - 1]
        rec.el.currentTime = Math.max(0, endSec - 1.5)
        await new Promise((r) => setTimeout(r, 3500))
        return { paused: rec.el.paused, currentTime: rec.el.currentTime }
      }, cue.endMs / 1000)
      row.endCheck = endCheck
      row.ok = endCheck.paused && endCheck.currentTime <= cue.endMs / 1000 + 0.4
    } else row.ok = ok
    report.cues.push(row)
    if (!row.ok) report.failures.push({ check: 'cue', ...row })
    if (status === 'playing') await btn.click()
    await page.waitForTimeout(400)
  }

  const blockById = {}
  ;(function walk(o) {
    if (Array.isArray(o)) return o.forEach(walk)
    if (!o || typeof o !== 'object') return
    if (typeof o.blockId === 'string' && typeof o.kind === 'string') blockById[o.blockId] = o
    for (const k in o) walk(o[k])
  })(doc)
  const savedRows = async (blockId) => {
    const { data, error } = await sb
      .from('user_ebook_answers')
      .select('item_id')
      .eq('user_id', user.id)
      .eq('chapter_id', chapter.id)
      .eq('block_id', blockId)
      .is('deleted_at', null)
    if (error) throw error
    return data.length
  }
  const gradeStates = async (block) => [
    ...new Set(
      await block
        .locator('[data-grade-status], [data-grade-badge]')
        .evaluateAll((els) => els.map((e) => e.getAttribute('data-grade-status') ?? e.getAttribute('data-grade-badge')).filter(Boolean)),
    ),
  ]
  const savedAfterReset = async (blockId) => {
    let n = await savedRows(blockId)
    for (let i = 0; i < 16 && n > 0; i++) {
      await page.waitForTimeout(500)
      n = await savedRows(blockId)
    }
    return n
  }
  const savedEventually = async (blockId) => {
    let n = await savedRows(blockId)
    for (let i = 0; i < 24 && n === 0; i++) {
      await page.waitForTimeout(500)
      n = await savedRows(blockId)
    }
    return n
  }
  const resetBlock = async (block) => {
    const resetBtn = block.getByRole('button', { name: 'Làm lại', exact: true })
    if ((await resetBtn.count()) === 0) return false
    await resetBtn.first().click()
    await page.waitForTimeout(300)
    const confirm = block.getByRole('button', { name: 'Đặt lại', exact: true })
    if ((await confirm.count()) === 0) return false
    await confirm.first().click()
    await page.waitForTimeout(2500)
    return true
  }
  const scopeOf = (block, part) => (part === undefined ? block : block.locator(`[data-exercise-part="${part}"]`))
  const clickTargets = (scope) => scope.locator('button[aria-pressed]:not([data-audio-status])')
  const blankInputs = (scope) => scope.locator('input[data-ebook-blank]')
  const answer = async (block, key, which) => {
    const scope = scopeOf(block, key.part)
    const target = key.mode === 'click' ? clickTargets(scope).nth(key[which]) : blankInputs(scope).nth(key.input)
    if (key.mode === 'click') await target.click()
    else {
      await target.click()
      await target.fill('')
      await target.pressSequentially(key[which], { delay: 20 })
    }
    await target.evaluate((el) => {
      for (const old of document.querySelectorAll('[data-answered-target]')) old.removeAttribute('data-answered-target')
      el.setAttribute('data-answered-target', '')
    })
    await page.waitForTimeout(400)
  }
  const itemStates = (block) =>
    block.evaluate((root) => {
      const marker = '[data-grade-status], [data-grade-badge]'
      let el = root.querySelector('[data-answered-target]')
      while (el && el !== root && !el.querySelector(marker) && !el.matches(marker)) el = el.parentElement
      if (!el || el === root) return []
      const nodes = el.matches(marker) ? [el, ...el.querySelectorAll(marker)] : [...el.querySelectorAll(marker)]
      return [...new Set(nodes.map((n) => n.getAttribute('data-grade-status') ?? n.getAttribute('data-grade-badge')).filter(Boolean))]
    })
  const marks = (loc) =>
    loc.evaluateAll((els) =>
      els.flatMap((e) => [e, ...e.querySelectorAll('[data-grade-status], [data-grade-badge]')]).map((n) => n.getAttribute('data-grade-status') ?? n.getAttribute('data-grade-badge')).filter(Boolean),
    )
  const openCheck = async (block, blockId, plan, check) => {
    const open = []
    for (const o of plan.open) {
      const input = blankInputs(scopeOf(block, o.part)).nth(o.input)
      await input.scrollIntoViewIfNeeded().catch(() => {})
      await input.click()
      await input.fill('')
      await input.pressSequentially('테스트', { delay: 20 })
      open.push({ ...o, inputFound: (await input.count()) > 0 })
    }
    const ungraded = []
    for (const u of plan.ungraded.slice(0, 1)) {
      const btn = clickTargets(scopeOf(block, u.part)).nth(u.click)
      await btn.click()
      await btn.evaluate((el) => {
        for (const old of document.querySelectorAll('[data-answered-target]')) old.removeAttribute('data-answered-target')
        el.setAttribute('data-answered-target', '')
      })
      ungraded.push({ ...u, pressed: (await btn.getAttribute('aria-pressed')) === 'true' })
    }
    await page.waitForTimeout(400)
    const checkEnabled = await check.first().isEnabled()
    if (checkEnabled) {
      await check.first().click()
      await page.waitForTimeout(2500)
    }
    for (const o of open) {
      const input = blankInputs(scopeOf(block, o.part)).nth(o.input)
      o.marks = await marks(input)
      const revealBtn = block.locator('[data-open-blank-samples] button[aria-expanded]')
      o.revealButtons = await revealBtn.count()
      let shown = block.locator(`[data-drill-sample="${o.blankId}"]`)
      if ((await shown.count()) === 0) {
        for (const b of await revealBtn.all()) if ((await b.getAttribute('aria-expanded')) !== 'true') await b.click()
        await page.waitForTimeout(300)
        shown = block.locator(`[data-drill-sample="${o.blankId}"]`)
      }
      const text = (await shown.count()) > 0 ? ((await shown.first().textContent()) ?? '') : ''
      o.sampleShown = text.length > 0
      o.sampleMatches = sampleText(text) === sampleText(o.sampleAnswer)
      o.checkEnabled = checkEnabled
      o.ok = checkEnabled && o.inputFound && o.sampleShown && o.sampleMatches && !o.marks.some((m) => m === 'correct' || m === 'incorrect')
      delete o.sampleAnswer
    }
    for (const u of ungraded) {
      u.checkEnabled = checkEnabled
      u.marks = await itemStates(block)
      u.ok = u.pressed && !u.marks.some((m) => m === 'correct' || m === 'incorrect')
    }
    await block.screenshot({ path: path.join(shotDir, `${shortTag}-open-${blockId}.png`) })
    const saved = await savedEventually(blockId)
    const resetDone = await resetBlock(block)
    const savedAfter = await savedAfterReset(blockId)
    const rows = []
    if (open.length) rows.push({ check: 'open-sample', blockId, blanks: open, saved, resetDone, savedAfter, ok: open.every((o) => o.ok) && resetDone && savedAfter === 0 })
    if (ungraded.length) {
      rows.push({ check: 'ungraded', blockId, items: ungraded, saved, resetDone, savedAfter, ok: ungraded.every((u) => u.ok) && resetDone && savedAfter === 0 })
    }
    return rows
  }
  const autosaveCheck = async (block, blockId, kind, field) => {
    await field.first().click()
    await field.first().pressSequentially('테스트', { delay: 20 })
    await page.waitForTimeout(2500)
    const saved = await savedEventually(blockId)
    await block.screenshot({ path: path.join(shotDir, `${shortTag}-grade-${kind}.png`) })
    const resetDone = await resetBlock(block)
    const savedAfter = await savedAfterReset(blockId)
    const ok = saved > 0 && resetDone && savedAfter === 0
    const row = { kind, blockId, mode: 'autosave', saved, resetDone, savedAfter, ok }
    report.grading.push(row)
    if (!ok) report.failures.push({ check: 'grade', ...row })
  }
  const kinds = ['exercise-choice', 'exercise-match', 'exercise-fill', 'exercise-table', 'exercise-write', 'exercise-set']
  for (const kind of kinds) {
    const blocks = await page.locator(`[data-block-kind="${kind}"]`).all()
    let done = false
    let openDone = false
    for (const block of blocks) {
      if (done && openDone) break
      const blockId = (await block.getAttribute('data-block')) ?? ''
      const check = block.getByRole('button', { name: 'Kiểm tra', exact: true })
      const hasCheck = (await check.count()) > 0
      const field = block.locator('input:not([type="hidden"]), textarea')
      await block.scrollIntoViewIfNeeded().catch(() => {})
      if ((await savedRows(blockId)) > 0) {
        const preReset = await resetBlock(block)
        const left = await savedAfterReset(blockId)
        report.preCleared.push({ blockId, resetDone: preReset, left })
        if (!preReset || left > 0) report.failures.push({ check: 'pre-clear', blockId, resetDone: preReset, left })
      }
      if (hasCheck) {
        const plan = gradePlanOf(kind, blockById[blockId]?.payload)
        const key = done ? null : plan.graded
        if (key) {
          const tries = {}
          for (const which of ['right', 'wrong']) {
            await answer(block, key, which)
            await check.first().click()
            await page.waitForTimeout(2500)
            const statuses = await itemStates(block)
            if (which === 'right') await block.screenshot({ path: path.join(shotDir, `${shortTag}-grade-${kind}.png`) })
            const saved = await savedEventually(blockId)
            const resetDone = await resetBlock(block)
            const after = await gradeStates(block)
            const savedAfter = await savedAfterReset(blockId)
            tries[which] = { statuses, saved, resetDone, cleared: !after.some((st) => st === 'correct' || st === 'incorrect') && savedAfter === 0 }
          }
          const ok =
            tries.right.statuses.includes('correct') &&
            tries.wrong.statuses.includes('incorrect') &&
            tries.right.saved > 0 &&
            tries.right.resetDone &&
            tries.wrong.resetDone &&
            tries.right.cleared &&
            tries.wrong.cleared
          const row = { kind, blockId, mode: 'check', key: key.mode, ...(key.part === undefined ? {} : { part: key.part }), tries, ok }
          report.grading.push(row)
          if (!ok) report.failures.push({ check: 'grade', ...row })
          done = true
        }
        if (!openDone && (plan.open.length > 0 || plan.ungraded.length > 0)) {
          for (const row of await openCheck(block, blockId, plan, check)) {
            report.grading.push({ kind, ...row })
            if (!row.ok) report.failures.push({ kind, ...row })
          }
          openDone = true
        } else if (!done && !openDone && !key && plan.open.length === 0 && plan.ungraded.length === 0 && (await field.count()) > 0) {
          await autosaveCheck(block, blockId, kind, field)
          done = true
          openDone = true
        }
      } else if (!done) {
        if ((await field.count()) === 0) continue
        await autosaveCheck(block, blockId, kind, field)
        done = true
        openDone = true
      }
    }
    if (blocks.length === 0) report.grading.push({ kind, absent: 'no block of this kind in this chapter' })
    else if (!done && !openDone) {
      report.grading.push({ kind, skipped: 'no answerable block in this chapter' })
      report.failures.push({ check: 'grade', kind, skipped: true })
    }
  }
  await browser.close()

  report.progressReset = await resetProgress(sb, user.id, bookRow.id, { minRows: 1 })
  report.progressAfterReset = await progressState(sb, user.id, bookRow.id)
  const answersLeft = await answerRows()
  const beforeKeys = new Set(answersBefore.map(rowKey))
  report.answersPreexisting = answersBefore
  report.answersLeft = answersLeft
  report.answersAddedByRun = answersLeft.filter((r) => !beforeKeys.has(rowKey(r)))
  if (report.answersAddedByRun.length > 0) report.failures.push({ check: 'answers-left', rows: report.answersAddedByRun })
  if (!report.progressAfterReset.ok) report.failures.push({ check: 'progress-after-reset', state: report.progressAfterReset })
  report.pageErrors = pageErrors
  fs.mkdirSync(reportDir, { recursive: true })
  fs.writeFileSync(path.join(reportDir, `live-interactions-${unitTag}.json`), JSON.stringify(report, null, 2) + '\n', 'utf8')
  console.log(
    JSON.stringify(
      { offline: report.offline, cues: report.cues, grading: report.grading, reset: report.progressReset, progressAfterReset: report.progressAfterReset, answersPreexisting: answersBefore.length, answersAddedByRun: report.answersAddedByRun, pageErrors },
      null,
      1,
    ),
  )
  if (pageErrors.length || report.failures.length || !report.progressReset.ok) {
    console.error('INTERACTION CHECK FAILED', JSON.stringify(report.failures))
    process.exit(1)
  }
  console.log(`INTERACTION CHECK PASSED: book ${book.number}, chapter ${chapterNumber}, base ${BASE}, cue wait ${DEFAULTS.cueWaitMs} ms`)
})
