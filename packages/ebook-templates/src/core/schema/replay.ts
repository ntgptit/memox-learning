import type { EbookAudioCue } from './audio.ts'
import { formatEbookPath, type EbookBlock } from './blocks.ts'
import type { EbookChapterDocument } from './document.ts'

export interface ReplayReferenceIssue {
  path: string
  blockId: string
  targetBlockId: string
  reason: 'target_missing' | 'target_without_audio'
}

function blockAudioCue(block: EbookBlock): EbookAudioCue | undefined {
  return 'audioCue' in block.payload ? block.payload.audioCue : undefined
}

export function collectReplayCues(doc: EbookChapterDocument): ReadonlyMap<string, EbookAudioCue> {
  const cues = new Map<string, EbookAudioCue>()
  for (const page of doc.pages) {
    for (const block of page.blocks) {
      const cue = blockAudioCue(block)
      if (cue !== undefined) cues.set(block.blockId, cue)
    }
  }
  return cues
}

export function findReplayReferenceIssues(doc: EbookChapterDocument): ReplayReferenceIssue[] {
  const blockIds = new Set(doc.pages.flatMap((page) => page.blocks.map((block) => block.blockId)))
  const cues = collectReplayCues(doc)
  const issues: ReplayReferenceIssue[] = []
  doc.pages.forEach((page, pageIdx) => {
    page.blocks.forEach((block, blockIdx) => {
      if (block.kind !== 'exercise-write' || block.payload.replayOf === undefined) return
      const targetBlockId = block.payload.replayOf.blockId
      if (cues.has(targetBlockId)) return
      issues.push({
        path: formatEbookPath(['pages', pageIdx, 'blocks', blockIdx, 'payload', 'replayOf', 'blockId']),
        blockId: block.blockId,
        targetBlockId,
        reason: blockIds.has(targetBlockId) ? 'target_without_audio' : 'target_missing',
      })
    })
  })
  return issues
}
