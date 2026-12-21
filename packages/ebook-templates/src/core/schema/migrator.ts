import { CHAPTER_ACCENTS, PAGE_SIDES, ebookChapterDocumentSchema, type EbookChapterDocument } from './document.ts'
import { ebookBlockSchema, type EbookBlock } from './blocks.ts'
import {
  MAX_PAGE_EVIDENCE_LINKS,
  STUDY_GUIDE_MODES,
  collectPageEvidenceAnchorReport,
  ebookEvidenceLinkSchema,
} from './evidence.ts'
import { SCOPED_ID_REGEX } from './ids.ts'

export const CURRENT_EBOOK_SCHEMA_VERSION = 1 as const

export const UNSUPPORTED_BLOCK_TYPE_ID = 'core/reader:unsupported-block'

export interface ReplacedEbookBlock {
  pageId: string
  blockId: string
  kind: string
  issues: string[]
  issuePaths: string[]
}

export type MigrateEbookDocumentResult =
  | { ok: true; document: EbookChapterDocument; migratedFrom: number; replacedBlocks: ReplacedEbookBlock[] }
  | { ok: false; reason: 'unsupported_future_version'; schemaVersion: number }
  | { ok: false; reason: 'invalid_document'; issues: string[] }

export interface MigrateEbookDocumentOptions {
  tolerateUnknownBlocks?: boolean
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function issuePath(issue: { path: PropertyKey[] }, prefix: string[]): string {
  return [...prefix, ...issue.path.map(String)].join('.') || '<root>'
}

function formatIssues(issues: readonly { path: PropertyKey[]; message: string }[], prefix: string[] = []): string[] {
  return issues.map((issue) => `${issuePath(issue, prefix)}: ${issue.message}`)
}

function placeholderBlockId(raw: Record<string, unknown>, pageIdx: number, blockIdx: number): string {
  const candidate = raw.blockId
  if (typeof candidate === 'string' && SCOPED_ID_REGEX.test(candidate)) return candidate
  return `unsupported-p${String(pageIdx + 1)}-b${String(blockIdx + 1)}`
}

function placeholderFallbackText(raw: Record<string, unknown>): string | undefined {
  const direct = raw.fallbackText
  if (typeof direct === 'string' && direct.trim().length > 0) return direct.trim()
  const payload = raw.payload
  if (isRecord(payload) && typeof payload.fallbackText === 'string' && payload.fallbackText.trim().length > 0) {
    return payload.fallbackText.trim()
  }
  return undefined
}

export function createUnsupportedBlockPlaceholder(
  raw: unknown,
  pageIdx: number,
  blockIdx: number,
): { block: EbookBlock; kind: string } {
  const record = isRecord(raw) ? raw : {}
  const kind = typeof record.kind === 'string' && record.kind.length > 0 ? record.kind : 'unknown'
  const blockId = placeholderBlockId(record, pageIdx, blockIdx)
  const authorFallback = placeholderFallbackText(record)
  return {
    kind,
    block: {
      kind: 'custom',
      blockId,
      payload: {
        customTypeId: UNSUPPORTED_BLOCK_TYPE_ID,
        payloadVersion: 1,
        fallbackText: authorFallback ?? kind,
        data: { originalKind: kind, hasAuthorFallback: authorFallback !== undefined },
      },
    },
  }
}

export function isUnsupportedBlockPlaceholder(block: EbookBlock): boolean {
  return block.kind === 'custom' && block.payload.customTypeId === UNSUPPORTED_BLOCK_TYPE_ID
}

function sanitizeDocumentShell(raw: Record<string, unknown>): Record<string, unknown> {
  const next: Record<string, unknown> = { ...raw }
  if (next.chapterAccent !== undefined && !(CHAPTER_ACCENTS as readonly unknown[]).includes(next.chapterAccent)) {
    delete next.chapterAccent
  }
  if (next.direction !== undefined && next.direction !== 'ltr' && next.direction !== 'rtl') {
    delete next.direction
  }
  if (Array.isArray(next.pages)) next.pages = next.pages.map(sanitizePageShell)
  return next
}

const MAX_PAGE_LABEL_LENGTH = 40

const KNOWN_PAGE_KEYS = new Set([
  'pageId',
  'pageOrder',
  'pageLabel',
  'side',
  'pageKind',
  'studyGuideMode',
  'evidenceLinks',
  'blocks',
])

function sanitizePageShell(page: unknown): unknown {
  if (!isRecord(page)) return page
  const next: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(page)) {
    if (KNOWN_PAGE_KEYS.has(key)) next[key] = value
  }
  if (next.side !== undefined && !(PAGE_SIDES as readonly unknown[]).includes(next.side)) {
    delete next.side
  }
  if (next.studyGuideMode !== undefined && !(STUDY_GUIDE_MODES as readonly unknown[]).includes(next.studyGuideMode)) {
    delete next.studyGuideMode
  }
  if (typeof next.pageLabel === 'string' && next.pageLabel.length > MAX_PAGE_LABEL_LENGTH) {
    next.pageLabel = next.pageLabel.slice(0, MAX_PAGE_LABEL_LENGTH)
  }
  return next
}

function replaceUnknownBlocks(raw: Record<string, unknown>): {
  candidate: Record<string, unknown>
  replaced: ReplacedEbookBlock[]
} {
  const replaced: ReplacedEbookBlock[] = []
  const pages = Array.isArray(raw.pages) ? raw.pages : null
  if (pages === null) return { candidate: raw, replaced }
  const nextPages = pages.map((page, pageIdx) => {
    if (!isRecord(page) || !Array.isArray(page.blocks)) return page
    const pageId = typeof page.pageId === 'string' ? page.pageId : `page-${String(pageIdx + 1)}`
    const parsedBlocks: EbookBlock[] = []
    const blocks = page.blocks.map((block, blockIdx) => {
      const parsed = ebookBlockSchema.safeParse(block)
      if (parsed.success) {
        parsedBlocks.push(parsed.data)
        return block
      }
      const placeholder = createUnsupportedBlockPlaceholder(block, pageIdx, blockIdx)
      replaced.push({
        pageId,
        blockId: placeholder.block.blockId,
        kind: placeholder.kind,
        issues: formatIssues(parsed.error.issues, ['pages', String(pageIdx), 'blocks', String(blockIdx)]),
        issuePaths: parsed.error.issues.map((issue) => issuePath(issue, ['pages', String(pageIdx), 'blocks', String(blockIdx)])),
      })
      parsedBlocks.push(placeholder.block)
      return placeholder.block
    })
    const nextPage: Record<string, unknown> = { ...page, blocks }
    if (page.evidenceLinks !== undefined && !Array.isArray(page.evidenceLinks)) {
      delete nextPage.evidenceLinks
    } else if (Array.isArray(page.evidenceLinks)) {
      const { anchors: validAnchors, duplicateAnchors } = collectPageEvidenceAnchorReport({ blocks: parsedBlocks })
      const colliding = new Set(duplicateAnchors)
      const seenLinkIds = new Set<string>()
      const keptLinks = page.evidenceLinks.filter((rawLink) => {
        if (seenLinkIds.size >= MAX_PAGE_EVIDENCE_LINKS) return false
        const parsedLink = ebookEvidenceLinkSchema.safeParse(rawLink)
        if (!parsedLink.success) return false
        const link = parsedLink.data
        if (seenLinkIds.has(link.linkId)) return false
        if (!validAnchors.has(link.fromAnchor) || colliding.has(link.fromAnchor)) return false
        if (link.toAnchors.some((target) => !validAnchors.has(target) || colliding.has(target))) return false
        seenLinkIds.add(link.linkId)
        return true
      })
      nextPage.evidenceLinks = keptLinks
    }
    return nextPage
  })
  return { candidate: { ...raw, pages: nextPages }, replaced }
}

export function migrateEbookDocument(
  raw: unknown,
  options: MigrateEbookDocumentOptions = {},
): MigrateEbookDocumentResult {
  if (!isRecord(raw)) {
    return { ok: false, reason: 'invalid_document', issues: ['<root>: Expected an object'] }
  }

  const candidateVersion = raw.schemaVersion
  if (typeof candidateVersion === 'number' && Number.isInteger(candidateVersion) && candidateVersion > CURRENT_EBOOK_SCHEMA_VERSION) {
    return { ok: false, reason: 'unsupported_future_version', schemaVersion: candidateVersion }
  }

  const strict = ebookChapterDocumentSchema.safeParse(raw)
  if (strict.success) {
    return { ok: true, document: strict.data, migratedFrom: strict.data.schemaVersion, replacedBlocks: [] }
  }
  if (options.tolerateUnknownBlocks !== true) {
    return { ok: false, reason: 'invalid_document', issues: formatIssues(strict.error.issues) }
  }

  const { candidate, replaced } = replaceUnknownBlocks(sanitizeDocumentShell(raw))
  const tolerant = ebookChapterDocumentSchema.safeParse(candidate)
  if (!tolerant.success) {
    return { ok: false, reason: 'invalid_document', issues: formatIssues(tolerant.error.issues) }
  }
  return { ok: true, document: tolerant.data, migratedFrom: tolerant.data.schemaVersion, replacedBlocks: replaced }
}

export function parseMinTemplateVersion(raw: string | number | null | undefined): number {
  if (typeof raw === 'number') return Number.isInteger(raw) && raw > 0 ? raw : 1
  if (typeof raw !== 'string') return 1
  const match = /^\s*(\d+)/.exec(raw)
  if (match === null || match[1] === undefined) return 1
  const parsed = Number.parseInt(match[1], 10)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 1
}

export function formatMinTemplateVersion(templateVersion: number): string {
  return String(Number.isInteger(templateVersion) && templateVersion > 0 ? templateVersion : 1)
}
