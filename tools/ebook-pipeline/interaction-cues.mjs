// Matches audio buttons of a rendered chapter to cues of its active revision document,
// derives per-cue StudyGuide lock state, and computes full grading plans across all exercise kinds.

const PROTECTED_TRANSCRIPT_CUSTOM_TYPE_ID = 'topik/topik-2-recipe:listening-transcript'

// core/schema/audio.ts allows trackKey cues with or without transcriptFallback (B09, B36).
function isCueObject(o) {
  return Boolean(o && typeof o === 'object' && typeof o.trackKey === 'string' && o.trackKey.trim().length > 0)
}

export function effectivePageStudyGuideMode(page) {
  if (!page) return null
  if (page.studyGuideMode) return page.studyGuideMode
  const hasProtected = (page.blocks ?? []).some(
    (b) => b.kind === 'custom' && b.payload?.customTypeId === PROTECTED_TRANSCRIPT_CUSTOM_TYPE_ID,
  )
  return hasProtected ? 'after-check' : null
}

// Enumerate ALL audioCue owners matching core/schema/blocks.ts and core/schema/document.ts in rendering order (R4).
function collectBlockCues(block, page, out) {
  let cueIndexInBlock = 0
  const pushCue = (cue, ownerPath) => {
    if (!isCueObject(cue)) return
    out.push({
      cue,
      blockId: block.blockId,
      blockKind: block.kind,
      pageId: page.pageId,
      studyGuideMode: effectivePageStudyGuideMode(page),
      cueIndexInBlock: cueIndexInBlock++,
      ownerPath,
    })
  }
  const walkPayload = (kind, p, prefix) => {
    if (!p || typeof p !== 'object') return
    if (isCueObject(p.audioCue)) pushCue(p.audioCue, `${prefix}.audioCue`)
    switch (kind) {
      case 'vocab-grid':
      case 'vocab-strip':
      case 'glossary-box':
        ;(p.entries ?? []).forEach((e, i) => isCueObject(e?.audioCue) && pushCue(e.audioCue, `${prefix}.entries[${i}].audioCue`))
        break
      case 'dialogue':
      case 'example-box':
        ;(p.lines ?? []).forEach((l, i) => isCueObject(l?.audioCue) && pushCue(l.audioCue, `${prefix}.lines[${i}].audioCue`))
        break
      case 'reading-passage':
        ;(p.paragraphs ?? []).forEach((para, i) => isCueObject(para?.audioCue) && pushCue(para.audioCue, `${prefix}.paragraphs[${i}].audioCue`))
        break
      case 'grammar-box':
        ;(p.examples ?? []).forEach((ex, i) => isCueObject(ex?.audioCue) && pushCue(ex.audioCue, `${prefix}.examples[${i}].audioCue`))
        break
      case 'speaking-drill':
        ;(p.modelLines ?? []).forEach((line, i) => isCueObject(line?.audioCue) && pushCue(line.audioCue, `${prefix}.modelLines[${i}].audioCue`))
        break
      case 'labeled-diagram':
        ;(p.hotspots ?? []).forEach((spot, i) => isCueObject(spot?.audioCue) && pushCue(spot.audioCue, `${prefix}.hotspots[${i}].audioCue`))
        break
      case 'cue-table':
        ;(p.headerCells ?? []).forEach((cell, cIdx) => {
          if (cell && typeof cell === 'object' && isCueObject(cell.audioCue)) {
            pushCue(cell.audioCue, `${prefix}.headerCells[${cIdx}].audioCue`)
          }
        })
        ;(p.rows ?? []).forEach((row, rIdx) => {
          ;(row.cells ?? []).forEach((cell, cIdx) => {
            if (cell && typeof cell === 'object' && isCueObject(cell.audioCue)) {
              pushCue(cell.audioCue, `${prefix}.rows[${rIdx}].cells[${cIdx}].audioCue`)
            }
          })
        })
        break
      case 'hangeul-stroke-table':
        ;(p.rows ?? []).forEach((row, rIdx) => isCueObject(row?.audioCue) && pushCue(row.audioCue, `${prefix}.rows[${rIdx}].audioCue`))
        break
      case 'exercise-choice':
      case 'exercise-fill': {
        const items = Array.isArray(p.groups) ? p.groups.flatMap((g) => g.items ?? []) : (p.items ?? [])
        items.forEach((it, i) => isCueObject(it?.audioCue) && pushCue(it.audioCue, `${prefix}.items[${i}].audioCue`))
        break
      }
      case 'exercise-match':
        ;(p.leftItems ?? []).forEach((it, i) => isCueObject(it?.audioCue) && pushCue(it.audioCue, `${prefix}.leftItems[${i}].audioCue`))
        break
      case 'exercise-order':
      case 'exercise-write':
        ;(p.items ?? []).forEach((it, i) => isCueObject(it?.audioCue) && pushCue(it.audioCue, `${prefix}.items[${i}].audioCue`))
        break
      case 'exercise-set':
        ;(p.parts ?? []).forEach((part, i) => walkPayload(part.kind, part.payload, `${prefix}.parts[${i}].payload`))
        break
      case 'custom':
        if (isCueObject(p.data?.audioCue)) pushCue(p.data.audioCue, `${prefix}.data.audioCue`)
        if (Array.isArray(p.data?.lines)) {
          p.data.lines.forEach((line, i) => {
            if (isCueObject(line?.audioCue)) pushCue(line.audioCue, `${prefix}.data.lines[${i}].audioCue`)
          })
        }
        break
      default:
        break
    }
  }
  walkPayload(block.kind, block.payload, block.blockId)
}

export function collectCueEntries(doc) {
  const entries = []
  for (const page of doc.pages ?? []) {
    for (const block of page.blocks ?? []) {
      collectBlockCues(block, page, entries)
    }
  }
  return entries
}

export function collectCues(doc) {
  return collectCueEntries(doc).map((e) => e.cue)
}

export function indexBlocks(doc) {
  const blocks = new Map()
  const blockPage = new Map()
  for (const page of doc.pages ?? []) {
    for (const block of page.blocks ?? []) {
      blocks.set(block.blockId, block)
      blockPage.set(block.blockId, page)
    }
  }
  blocks.blockPage = blockPage
  return blocks
}

// Derive expected replayOf SOLELY from the document (NEVER let DOM replayOfAttr override it — R6).
export function resolveButtonCue({ blocks, cues = [], cueEntries = null, blockPage = null, hostBlockId = null, cueIndexInBlock = 0, label = '' }) {
  const pageMap = blockPage ?? blocks?.blockPage ?? new Map()
  const host = hostBlockId ? blocks.get(hostBlockId) : undefined
  const hostPage = hostBlockId ? pageMap.get(hostBlockId) : undefined
  const hostMode = effectivePageStudyGuideMode(hostPage)
  const docReplayOf = host?.payload?.replayOf?.blockId
  if (docReplayOf !== undefined && cueIndexInBlock === 0) {
    const target = blocks.get(docReplayOf)
    const cue = target?.payload?.audioCue
    const ok = isCueObject(cue)
    return {
      cue: ok ? cue : null,
      replayOf: docReplayOf,
      expectedReplayOf: docReplayOf,
      blockId: hostBlockId,
      cueIndexInBlock,
      lockedBeforeCheck: hostMode === 'after-check',
    }
  }
  const effectiveOwnIndex = docReplayOf !== undefined ? Math.max(0, cueIndexInBlock - 1) : cueIndexInBlock
  const cueLabel = (label ?? '').split(' — ')[0].trim()
  const entries = Array.isArray(cueEntries) ? cueEntries : []
  if (hostBlockId && entries.length > 0) {
    const owned = entries.filter((e) => e.blockId === hostBlockId)
    if (owned.length > 0) {
      const byIndex = owned[effectiveOwnIndex]
      const byLabel = cueLabel ? owned.find((e) => (e.cue.label ?? '').trim() === cueLabel) : null
      const picked =
        byIndex && (!cueLabel || !byIndex.cue.label || byIndex.cue.label.trim() === cueLabel)
          ? byIndex
          : byLabel ?? byIndex
      return {
        cue: picked?.cue ?? null,
        replayOf: undefined,
        expectedReplayOf: undefined,
        blockId: hostBlockId,
        cueIndexInBlock,
        lockedBeforeCheck: hostMode === 'after-check',
      }
    }
  }
  const list = entries.length > 0 ? entries.map((e) => e.cue) : cues
  const found = list.find((c) => (c.label ?? '').trim() === cueLabel) ?? null
  return {
    cue: found,
    replayOf: undefined,
    expectedReplayOf: undefined,
    blockId: hostBlockId,
    cueIndexInBlock,
    lockedBeforeCheck: hostMode === 'after-check',
  }
}

const itemsOf = (payload) => payload?.items ?? (payload?.groups ?? []).flatMap((g) => g.items ?? [])

function choicePlan(payload, part) {
  const items = itemsOf(payload)
  let offset = 0
  let graded = null
  const ungraded = []
  for (const item of items) {
    if (item.given === true) continue
    const opts = item.options ?? []
    const n = opts.length
    if (item.ungraded === true) {
      ungraded.push({ mode: 'click', part, itemId: item.itemId, click: offset })
    } else if (!graded && (item.correctOptionIds ?? []).length > 0) {
      const rightIndices = item.correctOptionIds
        .map((id) => opts.findIndex((o) => o.optionId === id))
        .filter((idx) => idx >= 0)
      const wrongIdx = opts.findIndex((o) => !item.correctOptionIds.includes(o.optionId))
      if (item.multiple === true && rightIndices.length === item.correctOptionIds.length && wrongIdx >= 0) {
        graded = {
          mode: 'multi-click',
          part,
          itemId: item.itemId,
          right: rightIndices.map((i) => offset + i),
          wrong: [offset + wrongIdx],
        }
      } else if (!item.multiple && rightIndices.length === 1 && wrongIdx >= 0) {
        graded = {
          mode: 'click',
          part,
          itemId: item.itemId,
          right: offset + rightIndices[0],
          wrong: offset + wrongIdx,
        }
      }
    }
    offset += n
  }
  return { graded, gradedParts: graded ? [graded] : [], open: [], ungraded, autosave: [], unsupported: [] }
}

function matchPlan(payload, part) {
  const left = (payload.leftItems ?? []).find((item) => item.given !== true)
  if (!left) return { graded: null, gradedParts: [], open: [], ungraded: [], autosave: [], unsupported: [] }
  const group = payload.groups?.find((g) => g.itemIds.includes(left.itemId))
  const opts = group ? payload.rightOptions.filter((o) => group.optionIds.includes(o.optionId)) : payload.rightOptions
  const pair = payload.pairs.find((pr) => pr.itemId === left.itemId)
  const right = opts.findIndex((o) => o.optionId === pair?.optionId)
  const wrong = opts.findIndex((_o, i) => i !== right)
  const graded = right < 0 || wrong < 0 ? null : { mode: 'click', part, itemId: left.itemId, right, wrong }
  return {
    graded,
    gradedParts: graded ? [graded] : [],
    open: [],
    ungraded: [],
    autosave: [],
    unsupported: [],
  }
}

function orderPlan(payload, part) {
  const items = payload.items ?? []
  for (let idx = 0; idx < items.length; idx++) {
    const item = items[idx]
    const tokens = item.tokens ?? []
    const correctOrder = item.correctOrders?.[0]
    if (!Array.isArray(correctOrder) || correctOrder.length < 2) continue
    const rightSeq = correctOrder.map((id) => tokens.findIndex((t) => t.optionId === id))
    if (rightSeq.some((i) => i < 0)) continue
    const wrongSeq = [...rightSeq].reverse()
    if (wrongSeq.every((v, i) => v === rightSeq[i])) {
      wrongSeq[0] = rightSeq[1]
      wrongSeq[1] = rightSeq[0]
    }
    const rightLabels = rightSeq.map((i) => tokens[i].text)
    const wrongLabels = wrongSeq.map((i) => tokens[i].text)
    const graded = {
      mode: 'order',
      part,
      itemId: item.itemId,
      itemIndex: idx,
      right: rightLabels,
      wrong: wrongLabels,
    }
    return {
      graded,
      gradedParts: [graded],
      open: [],
      ungraded: [],
      autosave: [],
      unsupported: [],
    }
  }
  return {
    graded: null,
    gradedParts: [],
    open: [],
    ungraded: [],
    autosave: [],
    unsupported: items.length > 0 ? ['exercise-order: no multi-token orderable item'] : [],
  }
}

const isContextItem = (item) => item.isContext === true

function fillPlan(payload, part) {
  let input = 0
  let graded = null
  const open = []
  for (const item of itemsOf(payload)) {
    if (isContextItem(item)) continue
    const segs =
      item.lines !== undefined
        ? item.lines.flatMap((line) => line.segments ?? [])
        : item.segments
    if (segs === undefined) {
      if (!graded && (item.acceptedAnswers ?? []).length > 0) {
        graded = { mode: 'type', part, itemId: item.itemId, input, right: item.acceptedAnswers[0], wrong: '테스트' }
      }
      input++
      continue
    }
    for (const sg of segs) {
      if (sg.kind === 'blank') {
        if (sg.given === true) continue
        if (sg.open === true) {
          if (typeof sg.sampleAnswer === 'string') {
            open.push({ part, input, itemId: sg.blankId, blankId: sg.blankId, sampleAnswer: sg.sampleAnswer })
          }
        } else if (!graded && (sg.acceptedAnswers ?? []).length > 0) {
          graded = { mode: 'type', part, itemId: sg.blankId, input, right: sg.acceptedAnswers[0], wrong: '테스트' }
        }
        input++
      } else if (sg.kind === 'choice' && sg.given !== true && !graded) {
        const rightIdx = (sg.options ?? []).findIndex((o) => o.optionId === sg.correctOptionId)
        const wrongIdx = (sg.options ?? []).findIndex((o) => o.optionId !== sg.correctOptionId)
        if (rightIdx >= 0 && wrongIdx >= 0) {
          graded = {
            mode: 'fill-choice',
            part,
            itemId: sg.choiceId,
            choiceId: sg.choiceId,
            right: rightIdx,
            wrong: wrongIdx,
          }
        }
      }
    }
  }
  return { graded, gradedParts: graded ? [graded] : [], open, ungraded: [], autosave: [], unsupported: [] }
}

function tablePlan(payload, part) {
  let inputIdx = 0
  let checkIdx = 0
  let graded = null
  const ungraded = []
  const autosave = []
  for (const row of payload.rows ?? []) {
    for (const cell of row.cells ?? []) {
      if (cell.kind === 'input') {
        if (!graded && (cell.acceptedAnswers ?? []).length > 0) {
          graded = { mode: 'type', part, itemId: cell.itemId, input: inputIdx, right: cell.acceptedAnswers[0], wrong: '테스트' }
        } else if (autosave.length === 0 && (!cell.acceptedAnswers || cell.acceptedAnswers.length === 0)) {
          autosave.push({ mode: 'type', part, itemId: cell.itemId, input: inputIdx })
        }
        inputIdx++
      } else if (cell.kind === 'check') {
        if (ungraded.length === 0) {
          ungraded.push({ mode: 'table-check', part, itemId: cell.itemId, checkIndex: checkIdx })
        }
        checkIdx++
      }
    }
  }
  return { graded, gradedParts: graded ? [graded] : [], open: [], ungraded, autosave, unsupported: [] }
}

function writePlan(payload, part) {
  const first = payload.items?.[0]
  const autosave = first ? [{ mode: 'write', part, itemId: first.itemId }] : []
  return { graded: null, gradedParts: [], open: [], ungraded: [], autosave, unsupported: [] }
}

export function gradePlanOf(kind, payload, part = undefined) {
  if (!payload) return { graded: null, gradedParts: [], open: [], ungraded: [], autosave: [], unsupported: [] }
  if (kind === 'exercise-choice') return choicePlan(payload, part)
  if (kind === 'exercise-match') return matchPlan(payload, part)
  if (kind === 'exercise-order') return orderPlan(payload, part)
  if (kind === 'exercise-fill') return fillPlan(payload, part)
  if (kind === 'exercise-table') return tablePlan(payload, part)
  if (kind === 'exercise-write') return writePlan(payload, part)
  if (kind === 'exercise-set') {
    const plan = { graded: null, gradedParts: [], open: [], ungraded: [], autosave: [], unsupported: [] }
    for (const p of payload.parts ?? []) {
      const sub = gradePlanOf(p.kind, p.payload, p.partId)
      if (!plan.graded && sub.graded) plan.graded = sub.graded
      plan.gradedParts.push(...sub.gradedParts)
      plan.open.push(...sub.open)
      plan.ungraded.push(...sub.ungraded)
      plan.autosave.push(...sub.autosave)
      plan.unsupported.push(...sub.unsupported)
    }
    return plan
  }
  return { graded: null, gradedParts: [], open: [], ungraded: [], autosave: [], unsupported: [`unsupported kind ${kind}`] }
}

export function buildExpectedInventory(doc) {
  const cueEntries = collectCueEntries(doc)
  const blocks = indexBlocks(doc)
  const replayBlocks = new Set()
  const expectedCues = []
  for (const page of doc.pages ?? []) {
    for (const block of page.blocks ?? []) {
      const replayTargetId = block.payload?.replayOf?.blockId
      if (replayTargetId) {
        const target = blocks.get(replayTargetId)
        if (target && isCueObject(target.payload?.audioCue)) {
          replayBlocks.add(block.blockId)
          expectedCues.push({
            cue: target.payload.audioCue,
            blockId: block.blockId,
            blockKind: block.kind,
            pageId: page.pageId,
            studyGuideMode: effectivePageStudyGuideMode(page),
            cueIndexInBlock: 0,
            replayOf: replayTargetId,
          })
        }
      }
    }
  }
  for (const entry of cueEntries) {
    expectedCues.push({
      ...entry,
      cueIndexInBlock: replayBlocks.has(entry.blockId) ? entry.cueIndexInBlock + 1 : entry.cueIndexInBlock,
    })
  }
  const exercises = []
  const EXERCISE_KINDS = new Set([
    'exercise-choice',
    'exercise-match',
    'exercise-order',
    'exercise-fill',
    'exercise-table',
    'exercise-write',
    'exercise-set',
  ])
  for (const page of doc.pages ?? []) {
    for (const block of page.blocks ?? []) {
      if (!EXERCISE_KINDS.has(block.kind)) continue
      exercises.push({
        blockId: block.blockId,
        kind: block.kind,
        exerciseVersion: block.exerciseVersion,
        pageId: page.pageId,
        studyGuideMode: effectivePageStudyGuideMode(page),
        plan: gradePlanOf(block.kind, block.payload),
      })
    }
  }
  return { cueEntries, expectedCues, exercises, blocks }
}

export const sampleText = (s) => String(s ?? '').replace(/[\s*_]/g, '')
