import {
  collectPageEvidenceAnchors,
  exerciseBlockItems,
  type EbookBlock,
  type EbookEvidenceLink,
} from '../schema/index.ts'

export interface NoteItemOwner {
  readonly blockId: string
  readonly itemId: string
  readonly label: string
}

const PROTECTED_TRANSCRIPT_CUSTOM_TYPE_ID = 'topik/topik-2-recipe:listening-transcript'
const SINGLE_NOTE_START_RE = /^\s*(\d+)\s*(?:\.|(?:\))|번)(?!\s*[~～\-–,])/
const SINGLE_TRANSCRIPT_TITLE_RE = /^\s*(?:(\d+)\s*번(?:\s|$)|\[\s*(?:듣기\s*)?(\d+)\s*\](?!\s*[~～\-–,]))/
const OPTION_ANCHOR_RE = /^option(?:-end)?:([^:]+):/

interface ChoiceItemLabel {
  readonly itemId: string
  readonly label: string
}

function choiceCheckableItems(block: EbookBlock): ChoiceItemLabel[] {
  if (block.kind !== 'exercise-choice') return []
  return exerciseBlockItems(block.payload)
    .map((item, idx) => ({
      itemId: item.itemId,
      ungraded: item.ungraded === true || item.given === true,
      label: item.sourceLabel?.trim() || String(idx + 1),
    }))
    .filter((entry) => !entry.ungraded)
    .map(({ itemId, label }) => ({ itemId, label }))
}

function transcriptMeta(block: EbookBlock): { title: string; lineTexts: string[] } | null {
  if (block.kind !== 'custom' || block.payload.customTypeId !== PROTECTED_TRANSCRIPT_CUSTOM_TYPE_ID) return null
  const data = block.payload.data
  if (typeof data !== 'object' || data === null) return null
  const rec = data as Record<string, unknown>
  const title = typeof rec.title === 'string' ? rec.title.trim() : ''
  const rawLines = Array.isArray(rec.lines) ? rec.lines : []
  const lineTexts = rawLines
    .map((entry) => (typeof entry === 'object' && entry !== null && typeof (entry as Record<string, unknown>).text === 'string' ? String((entry as Record<string, unknown>).text) : ''))
    .filter((text) => text.length > 0)
  return { title, lineTexts }
}

export function resolveNoteItemOwners(
  blocks: readonly EbookBlock[],
  links: readonly EbookEvidenceLink[],
  noteOwners: Map<string, string>,
): Map<string, NoteItemOwner> {
  const result = new Map<string, NoteItemOwner>()
  const choiceItemsByBlock = new Map<string, ChoiceItemLabel[]>()
  const blockById = new Map<string, EbookBlock>()
  const blockIdByAnchor = new Map<string, string>()

  for (const block of blocks) {
    blockById.set(block.blockId, block)
    const items = choiceCheckableItems(block)
    if (items.length > 0) choiceItemsByBlock.set(block.blockId, items)
    for (const ref of collectPageEvidenceAnchors({ blocks: [block] })) {
      if (!blockIdByAnchor.has(ref)) blockIdByAnchor.set(ref, block.blockId)
    }
  }

  const linkedItemIdsByBlock = new Map<string, Set<string>>()
  const linkedExerciseBlocksByBlock = new Map<string, Set<string>>()
  for (const link of links) {
    const endpoints = [link.fromAnchor, ...link.toAnchors]
    const touchedBlocks = new Set<string>()
    const touchedItems = new Set<string>()
    for (const ref of endpoints) {
      const bid = blockIdByAnchor.get(ref)
      if (bid !== undefined) touchedBlocks.add(bid)
      const optMatch = OPTION_ANCHOR_RE.exec(ref)
      if (optMatch?.[1]) touchedItems.add(optMatch[1])
    }
    for (const bid of touchedBlocks) {
      if (touchedItems.size > 0) {
        const set = linkedItemIdsByBlock.get(bid) ?? new Set<string>()
        for (const iid of touchedItems) set.add(iid)
        linkedItemIdsByBlock.set(bid, set)
      }
      for (const otherBid of touchedBlocks) {
        if (otherBid !== bid && choiceItemsByBlock.has(otherBid)) {
          const set = linkedExerciseBlocksByBlock.get(bid) ?? new Set<string>()
          set.add(otherBid)
          linkedExerciseBlocksByBlock.set(bid, set)
        }
      }
    }
  }

  const hasConflictLinks = (noteBlockId: string, expectedBlockId: string, expectedItemId: string): boolean => {
    const linkedBlocks = linkedExerciseBlocksByBlock.get(noteBlockId)
    if (linkedBlocks !== undefined) {
      for (const bid of linkedBlocks) {
        if (bid !== expectedBlockId) return true
      }
    }
    const linkedItems = linkedItemIdsByBlock.get(noteBlockId)
    if (linkedItems !== undefined) {
      for (const iid of linkedItems) {
        if (iid !== expectedItemId) return true
      }
    }
    return false
  }

  for (const block of blocks) {
    if (block.kind === 'page-note' && block.payload.tone === 'info') {
      const ownerId = noteOwners.get(block.blockId)
      if (ownerId === undefined) continue
      const items = choiceItemsByBlock.get(ownerId)
      if (items === undefined || items.length <= 1) continue
      const nonEmptyLines = (block.payload.body ?? '')
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line.length > 0)
      const firstLine = nonEmptyLines[0]
      if (!firstLine) continue
      const match = SINGLE_NOTE_START_RE.exec(firstLine)
      const num = match?.[1]
      if (!num) continue
      const labelSet = new Set(items.map((item) => item.label))
      const mentionsOtherItem = nonEmptyLines.slice(1).some((line) => {
        const lineMatch = SINGLE_NOTE_START_RE.exec(line)
        return lineMatch?.[1] !== undefined && lineMatch[1] !== num && labelSet.has(lineMatch[1])
      })
      if (mentionsOtherItem) continue
      const matchingItems = items.filter((item) => item.label === num)
      if (matchingItems.length !== 1) continue
      const target = matchingItems[0]!
      if (hasConflictLinks(block.blockId, ownerId, target.itemId)) continue
      result.set(block.blockId, { blockId: ownerId, itemId: target.itemId, label: target.label })
      continue
    }

    const trMeta = transcriptMeta(block)
    if (trMeta !== null) {
      const titleMatch = SINGLE_TRANSCRIPT_TITLE_RE.exec(trMeta.title)
      const num = titleMatch?.[1] ?? titleMatch?.[2]
      if (!num) continue
      const existingOwner = noteOwners.get(block.blockId)
      const candidateBlocks: Array<{ blockId: string; items: ChoiceItemLabel[] }> =
        existingOwner !== undefined && choiceItemsByBlock.has(existingOwner)
          ? [{ blockId: existingOwner, items: choiceItemsByBlock.get(existingOwner)! }]
          : [...choiceItemsByBlock.entries()]
              .filter(([, items]) => items.some((item) => item.label === num))
              .map(([blockId, items]) => ({ blockId, items }))
      if (candidateBlocks.length !== 1) continue
      const candidate = candidateBlocks[0]!
      if (candidate.items.length <= 1) continue
      const labelSet = new Set(candidate.items.map((item) => item.label))
      const mentionsOtherItem = trMeta.lineTexts.some((line) => {
        const lineMatch = SINGLE_NOTE_START_RE.exec(line)
        return lineMatch?.[1] !== undefined && lineMatch[1] !== num && labelSet.has(lineMatch[1])
      })
      if (mentionsOtherItem) continue
      const matchingItems = candidate.items.filter((item) => item.label === num)
      if (matchingItems.length !== 1) continue
      const target = matchingItems[0]!
      if (hasConflictLinks(block.blockId, candidate.blockId, target.itemId)) continue
      if (!noteOwners.has(block.blockId)) noteOwners.set(block.blockId, candidate.blockId)
      result.set(block.blockId, { blockId: candidate.blockId, itemId: target.itemId, label: target.label })
    }
  }

  return result
}
