import {
  isKnownEbookBlockKind,
  migrateEbookDocument,
  parseMinTemplateVersion,
  type EbookChapterDocument,
  type ReplacedEbookBlock,
} from '@memox/ebook-templates/schema'

import { createLogger, type Logger } from '@/shared/logging/logger'

export type ChapterDocumentGate =
  | { state: 'absent' }
  | { state: 'ready'; document: EbookChapterDocument; replacedBlocks: readonly ReplacedEbookBlock[] }
  | { state: 'needsAppUpdate'; schemaVersion: number }
  | { state: 'invalid'; issues: readonly string[] }

const ABSENT: ChapterDocumentGate = { state: 'absent' }

export function resolveChapterDocument(raw: string | undefined | null): ChapterDocumentGate {
  if (raw === undefined || raw === null) return ABSENT
  let json: unknown
  try {
    json = JSON.parse(raw)
  } catch {
    return { state: 'invalid', issues: ['document_json is not valid JSON'] }
  }
  const result = migrateEbookDocument(json, { tolerateUnknownBlocks: true })
  if (result.ok) return { state: 'ready', document: result.document, replacedBlocks: result.replacedBlocks }
  if (result.reason === 'unsupported_future_version') return { state: 'needsAppUpdate', schemaVersion: result.schemaVersion }
  return { state: 'invalid', issues: result.issues }
}

export function isTemplateOutdated(minTemplateVersion: string | null | undefined, loadedTemplateVersion: number | null): boolean {
  if (loadedTemplateVersion === null) return false
  return parseMinTemplateVersion(minTemplateVersion) > loadedTemplateVersion
}

export type ChapterReaderStatus = 'ready' | 'syncing' | 'needsAppUpdate' | 'invalidDocument'

export function readerStatusOf(gate: ChapterDocumentGate): ChapterReaderStatus {
  switch (gate.state) {
    case 'absent':
      return 'syncing'
    case 'ready':
      return 'ready'
    case 'needsAppUpdate':
      return 'needsAppUpdate'
    case 'invalid':
      return 'invalidDocument'
  }
}

export interface ReplacedBlockCounts {
  unsupported: number
  broken: number
}

export function replacedBlockCounts(gate: ChapterDocumentGate): ReplacedBlockCounts {
  if (gate.state !== 'ready') return { unsupported: 0, broken: 0 }
  const broken = gate.replacedBlocks.filter((block) => isKnownEbookBlockKind(block.kind)).length
  return { unsupported: gate.replacedBlocks.length - broken, broken }
}

const MAX_LOGGED_BLOCKS = 10

export interface ReplacedBlocksLogDetails {
  chapterId: string
  revisionId: string | null
  count: number
  blocks: ReadonlyArray<{ blockId: string; kind: string; known: boolean; path: string | null }>
}

export function replacedBlocksLogDetails(
  chapterId: string,
  revisionId: string | null,
  blocks: readonly ReplacedEbookBlock[],
): ReplacedBlocksLogDetails {
  return {
    chapterId,
    revisionId,
    count: blocks.length,
    blocks: blocks.slice(0, MAX_LOGGED_BLOCKS).map((block) => ({
      blockId: block.blockId,
      kind: block.kind,
      known: isKnownEbookBlockKind(block.kind),
      path: block.issuePaths[0] ?? null,
    })),
  }
}

export type ReplacedBlocksReporter = (chapterId: string, revisionId: string | null, gate: ChapterDocumentGate) => void

export function createReplacedBlocksReporter(log: Logger): ReplacedBlocksReporter {
  const reported = new Set<string>()
  return (chapterId, revisionId, gate) => {
    if (gate.state !== 'ready' || gate.replacedBlocks.length === 0) return
    const key = revisionId ?? `chapter:${chapterId}`
    if (reported.has(key)) return
    reported.add(key)
    try {
      log.warn(
        `replaced blocks chapter=${chapterId} revision=${revisionId ?? 'none'} count=${String(gate.replacedBlocks.length)}`,
        replacedBlocksLogDetails(chapterId, revisionId, gate.replacedBlocks),
      )
    } catch {
      return
    }
  }
}

export const reportReplacedBlocks: ReplacedBlocksReporter = createReplacedBlocksReporter(createLogger('ebook-document'))
