// Interaction check of one published chapter (Gate 5B): offline audio fallback & anti-spoiler lock,
// cue bounds (two-sided + short-clip event capture), graded/open/ungraded/order/table/write/set verification
// against exact DB rows, clean baseline enforcement, and scoped cleanup of only tested answers in finally.
// Usage: node tools/ebook-pipeline/verify-interactions.mjs --book N --chapters N [--base-url URL] [--out-dir DIR] [--allow-missing cdX-track-NN[,...]]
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
  readTrackMap,
  runMain,
  unitTag as tagOf,
} from './books.mjs'
import { launch, login, waitForPlaying } from './browser.mjs'
import { answerKey, progressState, resetChapterAnswers, resetProgress } from './reset-progress.mjs'
import { buildExpectedInventory, resolveButtonCue, sampleText } from './interaction-cues.mjs'

const OFFLINE_TOAST_TEXTS = [
  'Đang ngoại tuyến nên chưa phát được âm thanh này.',
  'You are offline, so this audio cannot play yet.',
  '오프라인 상태라 이 오디오를 재생할 수 없습니다.',
]

runMain(async () => {
  const args = parseArgs(process.argv.slice(2), {
    known: ['book', 'chapters', 'base-url', 'out-dir', 'allow-missing'],
  })
  const book = bookFromArgs(args)
  const BASE = baseUrlFromArgs(args, book)
  const onlyChapters = chaptersFromArgs(args, book.chapterCount)
  if (onlyChapters.length !== 1) {
    throw new Error('verify-interactions.mjs requires exactly one explicit chapter: pass --chapters <n> (never defaults to chapter 1)')
  }
  const chapterNumber = onlyChapters[0]
  const allowMissingKeys = new Set(
    String(args['allow-missing'] ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter((x) => x && x !== 'true'),
  )
  const unitTag = tagOf(chapterNumber)
  const shortTag = unitTag.replace('unit-', 'u')
  const reportDir = args['out-dir'] ? path.resolve(args['out-dir']) : book.dir
  const shotDir = args['out-dir'] ? path.join(reportDir, 'shots') : path.join(book.dir, 'live-verify-shots')
  assertOutsideRepo(reportDir, 'verify-interactions --out-dir')
  assertOutsideRepo(shotDir, 'verify-interactions shots dir')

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
  if (!chapter.published_revision_id) {
    throw new Error(`Chapter ${chapterNumber} has no published_revision_id; publish before running live interaction checks.`)
  }
  const { data: revRow, error: revErr } = await sb
    .from('ebook_chapter_revisions')
    .select('id, document_json')
    .eq('id', chapter.published_revision_id)
    .single()
  if (revErr) throw revErr
  const doc = revRow.document_json
  const durByKey = Object.fromEntries(readTrackMap(book).tracks.map((t) => [t.trackKey, t.dur_ms]))
  const inventory = buildExpectedInventory(doc)

  // Clean-baseline guard (includes shared book resume pointer check — B33).
  const baseline = await progressState(sb, user.id, bookRow.id, { chapterId: chapter.id })
  if (!baseline.ok) {
    throw new Error(
      `Refusing destructive interaction check on dirty baseline for user ${user.id} / book ${bookRow.id} / chapter ${chapter.id}: ` +
        `activeAnswers=${baseline.activeAnswersCount}, dirtyChapters=${baseline.dirtyChapters?.length ?? 0}, dirtyBook=${baseline.dirtyBook?.length ?? 0}. ` +
        `Use a dedicated clean test account or run reset-progress.mjs explicitly.`,
    )
  }

  fs.mkdirSync(shotDir, { recursive: true })
  const url = `${BASE}/ebooks/${bookRow.id}/chapters/${chapter.id}`
  const report = {
    base: BASE,
    book: book.number,
    chapter: chapterNumber,
    revisionId: chapter.published_revision_id,
    offline: [],
    cues: [],
    grading: [],
    audioLeftOut: [],
    failures: [],
  }
  // Track exact (blockId, itemId, exerciseVersion) touched by THIS run so finally only tombstones our own test rows (B33).
  const testedAnswerKeys = new Set()
  const cueKey = (c) => `${c.trackKey}:${c.startMs ?? ''}:${c.endMs ?? ''}:${c.transcriptFallback ?? ''}`

  const { browser, context, page, pageErrors } = await launch(require, { audio: true })
  let runError = null
  try {
    await login(page, BASE, admin, { expectedProjectRef: projectRef })

    const openChapter = async () => {
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 })
      await page.waitForSelector(`[data-book="${book.templateKey}"]`, { timeout: 30000 })
      await page.waitForTimeout(2500)
    }

    const resolveDomAudioButtons = async () => {
      const btns = await page.locator('[data-audio-status]').all()
      const blockSeenCount = new Map()
      const resolved = []
      for (const btn of btns) {
        const meta = await btn.evaluate((el) => ({
          label: el.getAttribute('aria-label') ?? '',
          hostBlockId: el.closest('[data-block]')?.getAttribute('data-block') ?? null,
          replayOfAttr: el.closest('[data-replay-of]')?.getAttribute('data-replay-of') ?? null,
        }))
        const idx = meta.hostBlockId ? (blockSeenCount.get(meta.hostBlockId) ?? 0) : 0
        if (meta.hostBlockId) blockSeenCount.set(meta.hostBlockId, idx + 1)
        // R6: do NOT pass DOM replayOfAttr into resolver — expectation comes solely from the document!
        const info = resolveButtonCue({
          blocks: inventory.blocks,
          cueEntries: inventory.cueEntries,
          hostBlockId: meta.hostBlockId,
          cueIndexInBlock: idx,
          label: meta.label,
        })
        resolved.push({ btn, meta, info })
      }
      return resolved
    }

    const isOfflineToastVisible = async () =>
      page.evaluate((texts) => {
        const bodyText = document.body?.innerText ?? ''
        if (texts.some((t) => bodyText.includes(t))) return true
        const alerts = [...document.querySelectorAll('[role="status"], [role="alert"], [data-toast]')].filter((el) => {
          const r = el.getBoundingClientRect()
          return r.width > 0 && r.height > 0 && (el.textContent ?? '').trim().length > 0
        })
        return alerts.some((el) => /offline|ngoại tuyến|오프라인/i.test(el.textContent ?? ''))
      }, OFFLINE_TOAST_TEXTS)

    // --- 1. Offline audio check (anti-spoiler lock aware + concurrent toast observation) ---
    await openChapter()
    const offlineButtons = await resolveDomAudioButtons()
    if (offlineButtons.length < inventory.expectedCues.length) {
      report.failures.push({
        check: 'missing-audio-buttons',
        expected: inventory.expectedCues.length,
        rendered: offlineButtons.length,
      })
    }
    await context.setOffline(true)
    let lastOfflineCue = null
    for (const { btn, meta, info } of offlineButtons) {
      const { cue, expectedReplayOf, lockedBeforeCheck } = info
      if (cue && allowMissingKeys.has(cue.trackKey)) {
        if (!report.audioLeftOut.includes(cue.trackKey)) report.audioLeftOut.push(cue.trackKey)
        continue
      }
      await btn.scrollIntoViewIfNeeded()
      const fallback = btn.locator('xpath=following-sibling::span[1]')
      const before = await fallback.count()
      await btn.click()

      let toastObserved = false
      let fallbackText = ''
      const expectedFallback = typeof cue?.transcriptFallback === 'string' ? cue.transcriptFallback.trim() : ''
      const expectVisibleFallback = !lockedBeforeCheck && expectedFallback.length > 0
      const polls = expectVisibleFallback ? 20 : 8
      for (let i = 0; i < polls; i++) {
        await page.waitForTimeout(200)
        if (!toastObserved && (await isOfflineToastVisible())) toastObserved = true
        if ((await fallback.count()) > 0) {
          const txt = ((await fallback.first().textContent()) ?? '').trim()
          if (txt) fallbackText = txt
        }
        if (!expectVisibleFallback && toastObserved && i >= 5) break
        if (expectVisibleFallback && toastObserved && fallbackText) break
      }

      const status = (await btn.getAttribute('data-audio-status')) ?? 'idle'
      const domReplayOf = meta.replayOfAttr
      const sharedFallback =
        expectedReplayOf !== undefined &&
        cue !== null &&
        lastOfflineCue !== null &&
        (lastOfflineCue.cueId ?? cueKey(lastOfflineCue)) === (cue.cueId ?? cueKey(cue))
      const fallbackMatches = !expectVisibleFallback
        ? fallbackText.length === 0
        : Boolean(cue) && fallbackText === expectedFallback

      const row = {
        blockId: meta.hostBlockId,
        label: meta.label,
        ...(expectedReplayOf === undefined && domReplayOf === null ? {} : { expectedReplayOf: expectedReplayOf ?? null, domReplayOf, sharedFallback }),
        trackKey: cue?.trackKey ?? null,
        lockedBeforeCheck,
        status,
        toastObserved,
        fallbackBefore: before,
        fallbackChars: fallbackText.length,
        fallbackMatches,
      }
      report.offline.push(row)
      lastOfflineCue = cue

      if (!cue) report.failures.push({ check: 'unresolved-cue', ...row })
      if ((expectedReplayOf ?? null) !== domReplayOf) report.failures.push({ check: 'replay-target', ...row })
      if (status === 'playing') {
        await btn.click()
        report.failures.push({ check: 'offline-played', ...row })
      } else if (lockedBeforeCheck) {
        if (fallbackText.length > 0) report.failures.push({ check: 'offline-transcript-leak', ...row })
        if (!toastObserved) report.failures.push({ check: 'offline-no-notice', ...row })
      } else if (!expectVisibleFallback) {
        if (fallbackText.length > 0 || !toastObserved) report.failures.push({ check: 'offline', ...row })
      } else if ((before !== 0 && !sharedFallback) || !fallbackMatches || !toastObserved) {
        report.failures.push({ check: 'offline', ...row })
      }
      await page.waitForTimeout(250)
    }
    const readable = await page.locator('[data-book] [data-page-id]').count()
    report.offlinePagesStillRendered = readable
    if (readable < (doc.pages?.length ?? 1)) {
      report.failures.push({ check: 'offline-pages', expected: doc.pages?.length ?? 1, readable })
    }
    await page.screenshot({ path: path.join(shotDir, `${shortTag}-offline.png`), fullPage: false })
    await context.setOffline(false)

    // --- 2. Online audio playback & two-sided cue bounds (handles short <250ms clips via __ebAudio events — B31) ---
    await openChapter()
    const onlineButtons = await resolveDomAudioButtons()
    for (const { btn, meta, info } of onlineButtons) {
      const { cue, expectedReplayOf } = info
      if (cue && allowMissingKeys.has(cue.trackKey)) {
        if (!report.audioLeftOut.includes(cue.trackKey)) report.audioLeftOut.push(cue.trackKey)
        continue
      }
      await btn.scrollIntoViewIfNeeded()
      const before = await page.evaluate(() => window.__ebAudio.length)
      await btn.click()
      // Poll until either UI shows playing/error OR __ebAudio records playback (catches sub-250ms clips cleanly!)
      let status = (await btn.getAttribute('data-audio-status')) ?? 'idle'
      let media = null
      const maxSteps = Math.ceil(DEFAULTS.cueWaitMs / 100)
      for (let i = 0; i < maxSteps; i++) {
        media = await page.evaluate((idx) => {
          if (window.__ebAudio.length <= idx) return null
          const rec = window.__ebAudio[window.__ebAudio.length - 1]
          return {
            startAt: rec.startAt,
            played: rec.played,
            ended: rec.ended,
            pausedAt: rec.pausedAt,
            maxTime: rec.maxTime,
            currentTime: rec.el.currentTime,
            duration: rec.el.duration,
            paused: rec.el.paused,
          }
        }, before)
        status = (await btn.getAttribute('data-audio-status')) ?? 'idle'
        if (status === 'playing' || status === 'error' || (media && (media.played || media.ended))) break
        await page.waitForTimeout(100)
      }

      const expectStart = cue?.startMs !== undefined ? cue.startMs / 1000 : 0
      const expectEnd = cue?.endMs !== undefined ? cue.endMs / 1000 : cue && durByKey[cue.trackKey] !== undefined ? durByKey[cue.trackKey] / 1000 : null
      const segmentLen = expectEnd !== null ? Math.max(0.05, expectEnd - expectStart) : 5

      if (media && !media.paused && !media.ended) {
        await page.waitForTimeout(Math.min(1000, Math.max(150, Math.floor((segmentLen * 1000) / 3))))
        media = await page.evaluate((idx) => {
          const rec = window.__ebAudio[window.__ebAudio.length - 1]
          if (!rec || window.__ebAudio.length <= idx) return null
          return {
            startAt: rec.startAt,
            played: rec.played,
            ended: rec.ended,
            pausedAt: rec.pausedAt,
            maxTime: rec.maxTime,
            currentTime: rec.el.currentTime,
            duration: rec.el.duration,
            paused: rec.el.paused,
          }
        }, before)
      }

      const row = {
        blockId: meta.hostBlockId,
        label: meta.label,
        ...(expectedReplayOf === undefined ? {} : { expectedReplayOf }),
        trackKey: cue?.trackKey ?? null,
        status,
        media,
        expectStart,
        expectEnd,
      }
      const playedObserved = status === 'playing' || Boolean(media?.played) || Boolean(media?.ended)
      const startOk =
        Boolean(cue) &&
        playedObserved &&
        media !== null &&
        Math.abs(media.startAt - expectStart) < 0.5 &&
        media.maxTime >= expectStart &&
        (cue?.endMs !== undefined || (expectEnd !== null && Math.abs(media.duration - expectEnd) < 1))

      if (startOk && cue?.endMs !== undefined) {
        const endSec = cue.endMs / 1000
        let endCheck
        if (media.paused || media.ended) {
          endCheck = { paused: true, currentTime: media.pausedAt ?? media.currentTime }
        } else {
          const lead = Math.min(1.5, Math.max(0.25, segmentLen / 2))
          const seekTarget = Math.max(expectStart, endSec - lead)
          const waitMs = Math.ceil((endSec - seekTarget + 1.5) * 1000)
          endCheck = await page.evaluate(
            async ({ seekTo, wait }) => {
              const rec = window.__ebAudio[window.__ebAudio.length - 1]
              if (!rec.el.paused && rec.el.currentTime < seekTo) rec.el.currentTime = seekTo
              await new Promise((r) => setTimeout(r, wait))
              return { paused: rec.el.paused, currentTime: rec.pausedAt ?? rec.el.currentTime }
            },
            { seekTo: seekTarget, wait: waitMs },
          )
        }
        row.endCheck = endCheck
        row.ok = endCheck.paused && endCheck.currentTime >= endSec - 0.6 && endCheck.currentTime <= endSec + 0.6
      } else {
        row.ok = startOk
      }
      report.cues.push(row)
      if (!row.ok) report.failures.push({ check: 'cue', ...row })
      const liveStatus = (await btn.getAttribute('data-audio-status')) ?? 'idle'
      if (liveStatus === 'playing' || liveStatus === 'loading') await btn.click()
      await page.waitForTimeout(250)
    }

    // --- 3. Exercise grading, persistence (exact item/version/checked) & reset ---
    const queryBlockAnswers = async (blockId) => {
      const { data, error } = await sb
        .from('user_ebook_answers')
        .select('block_id, item_id, exercise_version, is_checked')
        .eq('user_id', user.id)
        .eq('chapter_id', chapter.id)
        .eq('block_id', blockId)
        .is('deleted_at', null)
      if (error) throw error
      return data ?? []
    }
    const waitForExactAnswer = async (blockId, itemId, expectedVersion, expectedChecked) => {
      testedAnswerKeys.add(answerKey(blockId, itemId, expectedVersion))
      for (let i = 0; i < 24; i++) {
        const rows = await queryBlockAnswers(blockId)
        const match = rows.find(
          (r) =>
            r.item_id === itemId &&
            r.exercise_version === expectedVersion &&
            r.is_checked === expectedChecked,
        )
        if (match) return { found: true, count: rows.length, row: match }
        await page.waitForTimeout(400)
      }
      const rows = await queryBlockAnswers(blockId)
      return { found: false, count: rows.length, rows }
    }
    const waitForBlockCleared = async (blockId) => {
      for (let i = 0; i < 20; i++) {
        const rows = await queryBlockAnswers(blockId)
        const ours = rows.filter((r) => testedAnswerKeys.has(answerKey(r.block_id, r.item_id, r.exercise_version)))
        if (ours.length === 0) return 0
        await page.waitForTimeout(400)
      }
      const rows = await queryBlockAnswers(blockId)
      return rows.filter((r) => testedAnswerKeys.has(answerKey(r.block_id, r.item_id, r.exercise_version))).length
    }
    const gradeStates = async (block) => [
      ...new Set(
        await block
          .locator('[data-grade-status], [data-grade-badge]')
          .evaluateAll((els) => els.map((e) => e.getAttribute('data-grade-status') ?? e.getAttribute('data-grade-badge')).filter(Boolean)),
      ),
    ]
    // B33: before invoking the reader's whole-block reset UI, verify no concurrent untested answers exist in this block!
    const resetBlock = async (block, blockId) => {
      const currentRows = await queryBlockAnswers(blockId)
      const concurrentUntested = currentRows.filter((r) => !testedAnswerKeys.has(answerKey(r.block_id, r.item_id, r.exercise_version)))
      if (concurrentUntested.length > 0) {
        throw new Error(
          `Refusing whole-block UI reset on "${blockId}": found concurrent untested answer(s): ` +
            concurrentUntested.map((r) => answerKey(r.block_id, r.item_id, r.exercise_version)).join(', '),
        )
      }
      const resetBtn = block.getByRole('button', { name: 'Làm lại', exact: true })
      if ((await resetBtn.count()) === 0) return false
      await resetBtn.first().click()
      await page.waitForTimeout(300)
      const confirm = block.getByRole('button', { name: 'Đặt lại', exact: true })
      if ((await confirm.count()) === 0) return false
      await confirm.first().click()
      await page.waitForTimeout(1500)
      return true
    }

    const scopeOf = (block, part) => (part === undefined ? block : block.locator(`[data-exercise-part="${part}"]`))
    const clickTargets = (scope) => scope.locator('button[aria-pressed]:not([data-audio-status]):not([data-table-check])')
    const blankInputs = (scope) => scope.locator('input[data-ebook-blank]')

    const markTarget = async (loc) => {
      await loc.evaluate((el) => {
        for (const old of document.querySelectorAll('[data-answered-target]')) old.removeAttribute('data-answered-target')
        el.setAttribute('data-answered-target', '')
      })
    }

    const answer = async (block, ex, key, which) => {
      // G4: register ownership BEFORE the first mutating UI interaction so interrupted runs still clean up this answer!
      testedAnswerKeys.add(answerKey(ex.blockId, key.itemId, ex.exerciseVersion))
      const scope = scopeOf(block, key.part)
      if (key.mode === 'click') {
        const target = clickTargets(scope).nth(key[which])
        await target.click()
        await markTarget(target)
      } else if (key.mode === 'multi-click') {
        let lastTarget = null
        for (const idx of key[which]) {
          lastTarget = clickTargets(scope).nth(idx)
          await lastTarget.click()
          await page.waitForTimeout(100)
        }
        if (lastTarget) await markTarget(lastTarget)
      } else if (key.mode === 'type') {
        const target = blankInputs(scope).nth(key.input)
        await target.click()
        await target.fill('')
        await target.pressSequentially(key[which], { delay: 20 })
        await markTarget(target)
      } else if (key.mode === 'fill-choice') {
        const group = scope.locator(`[data-fill-choice="${key.choiceId}"]`)
        const target = group.locator('button[aria-pressed]').nth(key[which])
        await target.click()
        await markTarget(target)
      } else if (key.mode === 'order') {
        const tokenContainer = scope.locator('[data-order-tokens]').nth(key.itemIndex ?? 0)
        let lastBtn = null
        for (const tokenText of key[which]) {
          const btn = tokenContainer.locator('button').filter({ hasText: tokenText }).first()
          await btn.click()
          lastBtn = btn
          await page.waitForTimeout(120)
        }
        const placedContainer = scope.locator('[data-order-placed]').nth(key.itemIndex ?? 0)
        await markTarget(placedContainer)
        if (!lastBtn) throw new Error(`order plan had empty sequence for ${key.itemId}`)
      }
      await page.waitForTimeout(350)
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

    const marksOf = (loc) =>
      loc.evaluateAll((els) =>
        els
          .flatMap((e) => [e, ...e.querySelectorAll('[data-grade-status], [data-grade-badge]')])
          .map((n) => n.getAttribute('data-grade-status') ?? n.getAttribute('data-grade-badge'))
          .filter(Boolean),
      )

    const openAndUngradedCheck = async (block, ex, check) => {
      const plan = ex.plan
      const open = []
      for (const o of plan.open) {
        testedAnswerKeys.add(answerKey(ex.blockId, o.itemId, ex.exerciseVersion))
        const input = blankInputs(scopeOf(block, o.part)).nth(o.input)
        await input.scrollIntoViewIfNeeded().catch(() => {})
        await input.click()
        await input.fill('')
        await input.pressSequentially('테스트', { delay: 20 })
        open.push({ ...o, inputFound: (await input.count()) > 0 })
      }
      const ungraded = []
      for (const u of plan.ungraded) {
        testedAnswerKeys.add(answerKey(ex.blockId, u.itemId, ex.exerciseVersion))
        const scope = scopeOf(block, u.part)
        if (u.mode === 'table-check') {
          // B32: BookCheckToggle renders <button data-table-check="" aria-pressed={checked}>
          const toggleBtn = scope.locator('button[data-table-check]').nth(u.checkIndex)
          await toggleBtn.click()
          await markTarget(toggleBtn)
          const pressed = (await toggleBtn.getAttribute('aria-pressed')) === 'true'
          ungraded.push({ ...u, pressed })
        } else {
          const btn = clickTargets(scope).nth(u.click)
          await btn.click()
          await markTarget(btn)
          ungraded.push({ ...u, pressed: (await btn.getAttribute('aria-pressed')) === 'true' })
        }
      }
      await page.waitForTimeout(400)
      const hasCheck = (await check.count()) > 0
      const checkEnabled = hasCheck ? await check.first().isEnabled() : false
      if (checkEnabled) {
        await check.first().click()
        await page.waitForTimeout(1800)
      }
      for (const o of open) {
        const input = blankInputs(scopeOf(block, o.part)).nth(o.input)
        o.marks = await marksOf(input)
        const revealBtn = block.locator('[data-open-blank-samples] button[aria-expanded]')
        o.revealButtons = await revealBtn.count()
        let shown = block.locator(`[data-drill-sample="${o.blankId}"]`)
        if ((await shown.count()) === 0) {
          for (const b of await revealBtn.all()) if ((await b.getAttribute('aria-expanded')) !== 'true') await b.click()
          await page.waitForTimeout(300)
          shown = block.locator(`[data-drill-sample="${o.blankId}"]`)
        }
        const text = (await shown.count()) > 0 ? ((await shown.first().textContent()) ?? '') : ''
        const persisted = await waitForExactAnswer(ex.blockId, o.itemId, ex.exerciseVersion, true)
        o.persisted = persisted.found
        o.sampleShown = text.length > 0
        o.sampleMatches = sampleText(text) === sampleText(o.sampleAnswer)
        o.checkEnabled = checkEnabled
        o.ok = checkEnabled && o.inputFound && o.sampleShown && o.sampleMatches && persisted.found && !o.marks.some((m) => m === 'correct' || m === 'incorrect')
        delete o.sampleAnswer
      }
      for (const u of ungraded) {
        u.checkEnabled = checkEnabled
        u.marks = await itemStates(block)
        // B32: exact boolean checked expectation (true if check ran, false otherwise — no wildcard null!)
        const expectedChecked = Boolean(checkEnabled)
        const persisted = await waitForExactAnswer(ex.blockId, u.itemId, ex.exerciseVersion, expectedChecked)
        u.persisted = persisted.found
        u.ok = u.pressed && persisted.found && !u.marks.some((m) => m === 'correct' || m === 'incorrect')
      }
      await block.screenshot({ path: path.join(shotDir, `${shortTag}-open-${ex.blockId}.png`) })
      const resetDone = await resetBlock(block, ex.blockId)
      const savedAfter = await waitForBlockCleared(ex.blockId)
      const rows = []
      if (open.length) {
        rows.push({
          check: 'open-sample',
          blockId: ex.blockId,
          blanks: open,
          resetDone,
          savedAfter,
          ok: open.every((o) => o.ok) && resetDone && savedAfter === 0,
        })
      }
      if (ungraded.length) {
        rows.push({
          check: 'ungraded',
          blockId: ex.blockId,
          items: ungraded,
          resetDone,
          savedAfter,
          ok: ungraded.every((u) => u.ok) && resetDone && savedAfter === 0,
        })
      }
      return rows
    }

    const autosaveCheck = async (block, ex, itemPlan) => {
      testedAnswerKeys.add(answerKey(ex.blockId, itemPlan.itemId, ex.exerciseVersion))
      const scope = scopeOf(block, itemPlan.part)
      const field =
        itemPlan.mode === 'type'
          ? blankInputs(scope).nth(itemPlan.input)
          : scope.locator('textarea, input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"])').first()
      await field.click()
      await field.fill('')
      await field.pressSequentially('테스트', { delay: 20 })
      const persisted = await waitForExactAnswer(ex.blockId, itemPlan.itemId, ex.exerciseVersion, false)
      await block.screenshot({ path: path.join(shotDir, `${shortTag}-grade-${ex.kind}.png`) })
      const resetDone = await resetBlock(block, ex.blockId)
      const savedAfter = await waitForBlockCleared(ex.blockId)
      const ok = persisted.found && resetDone && savedAfter === 0
      const row = {
        kind: ex.kind,
        blockId: ex.blockId,
        itemId: itemPlan.itemId,
        ...(itemPlan.part === undefined ? {} : { part: itemPlan.part }),
        mode: 'autosave',
        persisted: persisted.found,
        resetDone,
        savedAfter,
        ok,
      }
      report.grading.push(row)
      if (!ok) report.failures.push({ check: 'grade', ...row })
    }

    // Reconcile expected exercise blocks from active revision against rendered DOM!
    const byKind = new Map()
    for (const ex of inventory.exercises) {
      const domBlock = page.locator(`[data-block="${ex.blockId}"]`)
      if ((await domBlock.count()) === 0) {
        report.failures.push({ check: 'missing-exercise-block', blockId: ex.blockId, kind: ex.kind })
        continue
      }
      const list = byKind.get(ex.kind) ?? []
      list.push(ex)
      byKind.set(ex.kind, list)
    }

    const ALL_KINDS = ['exercise-choice', 'exercise-match', 'exercise-order', 'exercise-fill', 'exercise-table', 'exercise-write', 'exercise-set']
    for (const kind of ALL_KINDS) {
      const expectedOfKind = byKind.get(kind) ?? []
      if (expectedOfKind.length === 0) {
        report.grading.push({ kind, absent: 'not present in active published revision' })
        continue
      }
      // B32: for exercise-set, exercise EVERY expected set block and ALL of its sub-part plans (never stop after the first set)!
      const runAllBlocks = kind === 'exercise-set'
      let gradedDone = false
      let openDone = false
      let autosaveDone = false
      for (const ex of expectedOfKind) {
        if (!runAllBlocks && gradedDone && openDone && autosaveDone) break
        if (ex.plan.unsupported.length > 0) {
          report.failures.push({ check: 'unsupported-exercise-plan', kind, blockId: ex.blockId, reasons: ex.plan.unsupported })
          continue
        }
        const block = page.locator(`[data-block="${ex.blockId}"]`).first()
        await block.scrollIntoViewIfNeeded().catch(() => {})
        const check = block.getByRole('button', { name: 'Kiểm tra', exact: true })
        const hasCheck = (await check.count()) > 0
        const gradedTargets = ex.plan.gradedParts?.length ? ex.plan.gradedParts : ex.plan.graded ? [ex.plan.graded] : []
        let blockExercised = false

        if ((runAllBlocks || !gradedDone) && gradedTargets.length > 0) {
          if (!hasCheck) {
            report.failures.push({ check: 'missing-check-button', kind, blockId: ex.blockId })
          } else {
            for (const key of gradedTargets) {
              const tries = {}
              for (const which of ['right', 'wrong']) {
                await answer(block, ex, key, which)
                await check.first().click()
                const persisted = await waitForExactAnswer(ex.blockId, key.itemId, ex.exerciseVersion, true)
                await page.waitForTimeout(400)
                const statuses = await itemStates(block)
                if (which === 'right') await block.screenshot({ path: path.join(shotDir, `${shortTag}-grade-${kind}-${ex.blockId}.png`) })
                const resetDone = await resetBlock(block, ex.blockId)
                const after = await gradeStates(block)
                const savedAfter = await waitForBlockCleared(ex.blockId)
                tries[which] = {
                  itemId: key.itemId,
                  statuses,
                  persisted: persisted.found,
                  resetDone,
                  cleared: !after.some((st) => st === 'correct' || st === 'incorrect') && savedAfter === 0,
                }
              }
              const ok =
                tries.right.statuses.includes('correct') &&
                tries.wrong.statuses.includes('incorrect') &&
                tries.right.persisted &&
                tries.wrong.persisted &&
                tries.right.resetDone &&
                tries.wrong.resetDone &&
                tries.right.cleared &&
                tries.wrong.cleared
              const row = {
                kind,
                blockId: ex.blockId,
                mode: 'check',
                key: key.mode,
                itemId: key.itemId,
                ...(key.part === undefined ? {} : { part: key.part }),
                tries,
                ok,
              }
              report.grading.push(row)
              if (!ok) report.failures.push({ check: 'grade', ...row })
            }
            gradedDone = true
            blockExercised = true
          }
        }
        if ((runAllBlocks || !openDone) && (ex.plan.open.length > 0 || ex.plan.ungraded.length > 0)) {
          for (const row of await openAndUngradedCheck(block, ex, check)) {
            report.grading.push({ kind, ...row })
            if (!row.ok) report.failures.push({ kind, ...row })
          }
          openDone = true
          blockExercised = true
        }
        if ((runAllBlocks || !autosaveDone) && ex.plan.autosave.length > 0) {
          for (const autoItem of ex.plan.autosave) {
            await autosaveCheck(block, ex, autoItem)
          }
          autosaveDone = true
          blockExercised = true
        }
        if (runAllBlocks && !blockExercised) {
          report.grading.push({ kind, blockId: ex.blockId, skipped: 'no supported answer plan executed' })
          report.failures.push({ check: 'grade-incomplete-coverage', kind, blockId: ex.blockId })
        }
      }
      if (!gradedDone && !openDone && !autosaveDone) {
        report.grading.push({ kind, skipped: 'no supported answer plan executed' })
        report.failures.push({ check: 'grade-incomplete-coverage', kind })
      }
    }
  } catch (err) {
    runError = err
  } finally {
    await browser.close().catch(() => {})
    // B33: tombstone ONLY answers touched by this run, never wiping unrelated concurrent rows.
    const ansCleanup = await resetChapterAnswers(sb, user.id, bookRow.id, chapter.id, { onlyKeys: testedAnswerKeys })
    const progCleanup = await resetProgress(sb, user.id, bookRow.id, { chapterId: chapter.id })
    const afterState = await progressState(sb, user.id, bookRow.id, { chapterId: chapter.id })
    report.cleanup = { ansCleanup, progCleanup, afterState }
    if (!ansCleanup.ok || !progCleanup.ok || !afterState.ok) {
      report.failures.push({ check: 'cleanup', cleanup: report.cleanup })
    }
    report.pageErrors = pageErrors
    fs.mkdirSync(reportDir, { recursive: true })
    fs.writeFileSync(path.join(reportDir, `live-interactions-${unitTag}.json`), JSON.stringify(report, null, 2) + '\n', 'utf8')
  }

  if (runError) throw runError

  console.log(
    JSON.stringify(
      {
        offline: report.offline,
        cues: report.cues,
        grading: report.grading,
        cleanup: report.cleanup,
        pageErrors,
      },
      null,
      1,
    ),
  )
  if (pageErrors.length || report.failures.length) {
    console.error('INTERACTION CHECK FAILED', JSON.stringify(report.failures))
    process.exit(1)
  }
  console.log(`INTERACTION CHECK PASSED: book ${book.number}, chapter ${chapterNumber}, base ${BASE}, cue wait ${DEFAULTS.cueWaitMs} ms`)
})
