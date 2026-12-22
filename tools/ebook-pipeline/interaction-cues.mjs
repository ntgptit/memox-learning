// Matches audio buttons of a rendered chapter to cues of its document, and computes grading plans
// for exercise blocks (used by verify-interactions.mjs).

export function collectCues(doc) {
  const cues = []
  ;(function walk(o) {
    if (Array.isArray(o)) return o.forEach(walk)
    if (!o || typeof o !== 'object') return
    if (typeof o.trackKey === 'string' && typeof o.transcriptFallback === 'string') cues.push(o)
    for (const k in o) walk(o[k])
  })(doc)
  return cues
}

export function indexBlocks(doc) {
  const blocks = new Map()
  for (const page of doc.pages ?? []) for (const block of page.blocks ?? []) blocks.set(block.blockId, block)
  return blocks
}

export function resolveButtonCue({ blocks, cues, hostBlockId, label }) {
  const host = hostBlockId ? blocks.get(hostBlockId) : undefined
  const replayOf = host?.payload?.replayOf?.blockId
  if (replayOf !== undefined) {
    const cue = blocks.get(replayOf)?.payload?.audioCue
    const ok = cue && typeof cue.trackKey === 'string' && typeof cue.transcriptFallback === 'string'
    return { cue: ok ? cue : null, replayOf }
  }
  const cueLabel = (label ?? '').split(' — ')[0]
  return { cue: cues.find((c) => (c.label ?? '') === cueLabel) ?? null, replayOf: undefined }
}

const itemsOf = (payload) => payload?.items ?? (payload?.groups ?? []).flatMap((g) => g.items ?? [])

function choicePlan(payload, part) {
  const items = itemsOf(payload)
  let offset = 0
  let graded = null
  const ungraded = []
  for (const item of items) {
    const n = (item.options ?? []).length
    if (item.ungraded === true) ungraded.push({ part, itemId: item.itemId, click: offset })
    else if (!graded && !item.multiple && (item.correctOptionIds ?? []).length === 1) {
      const right = item.options.findIndex((o) => o.optionId === item.correctOptionIds[0])
      const wrong = item.options.findIndex((o) => !item.correctOptionIds.includes(o.optionId))
      if (right >= 0 && wrong >= 0) graded = { mode: 'click', part, right: offset + right, wrong: offset + wrong }
    }
    offset += n
  }
  return { graded, open: [], ungraded }
}

function matchPlan(payload, part) {
  const left = payload.leftItems?.[0]
  if (!left) return { graded: null, open: [], ungraded: [] }
  const group = payload.groups?.find((g) => g.itemIds.includes(left.itemId))
  const opts = group ? payload.rightOptions.filter((o) => group.optionIds.includes(o.optionId)) : payload.rightOptions
  const pair = payload.pairs.find((pr) => pr.itemId === left.itemId)
  const right = opts.findIndex((o) => o.optionId === pair?.optionId)
  return { graded: right < 0 ? null : { mode: 'click', part, right, wrong: right === 0 ? 1 : 0 }, open: [], ungraded: [] }
}

const isContextItem = (item) => item.isContext === true

function fillPlan(payload, part) {
  let input = 0
  let graded = null
  const open = []
  for (const item of itemsOf(payload)) {
    if (isContextItem(item)) continue
    if (item.segments === undefined) {
      if (!graded && (item.acceptedAnswers ?? []).length > 0) graded = { mode: 'type', part, input, right: item.acceptedAnswers[0], wrong: '테스트' }
      input++
      continue
    }
    for (const sg of item.segments) {
      if (sg.kind !== 'blank') continue
      if (sg.open === true) {
        if (typeof sg.sampleAnswer === 'string') open.push({ part, input, blankId: sg.blankId, sampleAnswer: sg.sampleAnswer })
      } else if (!graded && (sg.acceptedAnswers ?? []).length > 0) {
        graded = { mode: 'type', part, input, right: sg.acceptedAnswers[0], wrong: '테스트' }
      }
      input++
    }
  }
  return { graded, open, ungraded: [] }
}

export function gradePlanOf(kind, payload, part = undefined) {
  if (!payload) return { graded: null, open: [], ungraded: [] }
  if (kind === 'exercise-choice') return choicePlan(payload, part)
  if (kind === 'exercise-match') return matchPlan(payload, part)
  if (kind === 'exercise-fill') return fillPlan(payload, part)
  if (kind === 'exercise-set') {
    const plan = { graded: null, open: [], ungraded: [] }
    for (const p of payload.parts ?? []) {
      if (p.kind !== 'exercise-choice' && p.kind !== 'exercise-fill' && p.kind !== 'exercise-match') continue
      const sub = gradePlanOf(p.kind, p.payload, p.partId)
      if (!plan.graded && sub.graded) plan.graded = sub.graded
      plan.open.push(...sub.open)
      plan.ungraded.push(...sub.ungraded)
    }
    return plan
  }
  return { graded: null, open: [], ungraded: [] }
}

export const sampleText = (s) => String(s ?? '').replace(/[\s*_]/g, '')
