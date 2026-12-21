import { describe, expect, it, vi } from 'vitest'

import type { Logger } from '@/shared/logging/logger'

import {
  createReplacedBlocksReporter,
  isTemplateOutdated,
  readerStatusOf,
  replacedBlockCounts,
  resolveChapterDocument,
} from './ebook-document-gate'

function docJson(overrides: Record<string, unknown> = {}, blocks: unknown[] = []): string {
  return JSON.stringify({
    schemaVersion: 1,
    templateKey: 'korean-general/book-1',
    pages: [{ pageId: 'p-1', pageOrder: 1, pageLabel: '1', pageKind: 'lesson', blocks }],
    ...overrides,
  })
}

describe('resolveChapterDocument', () => {
  it('waits for sync while the revision is absent', () => {
    expect(readerStatusOf(resolveChapterDocument(undefined))).toBe('syncing')
  })

  it('asks for an app update when the document comes from a newer schema', () => {
    const gate = resolveChapterDocument(docJson({ schemaVersion: 2 }))
    expect(gate).toEqual({ state: 'needsAppUpdate', schemaVersion: 2 })
    expect(readerStatusOf(gate)).toBe('needsAppUpdate')
  })

  it('reports an invalid document instead of syncing forever', () => {
    expect(readerStatusOf(resolveChapterDocument('{not json'))).toBe('invalidDocument')
    expect(readerStatusOf(resolveChapterDocument(JSON.stringify({ schemaVersion: 1 })))).toBe('invalidDocument')
  })

  it('renders the rest of the chapter when one block has an unknown kind', () => {
    const gate = resolveChapterDocument(
      docJson({}, [
        { blockId: 'b-1', kind: 'section-heading', payload: { title: 'Hello' } },
        { blockId: 'b-2', kind: 'future-widget', payload: {} },
      ]),
    )
    expect(gate.state).toBe('ready')
    if (gate.state !== 'ready') return
    expect(gate.replacedBlocks.map((block) => block.blockId)).toEqual(['b-2'])
    expect(gate.document.pages[0]?.blocks.map((block) => block.kind)).toEqual(['section-heading', 'custom'])
  })
})

describe('isTemplateOutdated', () => {
  it('compares the integer template version, reading legacy semver text', () => {
    expect(isTemplateOutdated('1.0.0', 1)).toBe(false)
    expect(isTemplateOutdated('2', 1)).toBe(true)
    expect(isTemplateOutdated(null, 1)).toBe(false)
    expect(isTemplateOutdated('3', null)).toBe(false)
  })
})

const BROKEN_FILL = {
  blockId: 'u10-p225-q1',
  kind: 'exercise-fill',
  exerciseVersion: 1,
  payload: { items: [{ itemId: 'u10-p225-q1-i1', acceptedAnswers: ['할아버지'] }] },
}

const HEADING = { blockId: 'b-1', kind: 'section-heading', payload: { title: '우리 가족' } }

function fakeLogger() {
  const warn = vi.fn<(message: string, error?: unknown) => void>()
  const logger: Logger = { debug: vi.fn(), info: vi.fn(), warn, error: vi.fn() }
  return { logger, warn }
}

describe('replaced blocks', () => {
  it('counts an unknown kind as needing a newer app', () => {
    const gate = resolveChapterDocument(docJson({}, [HEADING, { blockId: 'b-2', kind: 'future-widget', payload: {} }]))
    expect(replacedBlockCounts(gate)).toEqual({ unsupported: 1, broken: 0 })
  })

  it('counts a known kind that fails the schema as broken data', () => {
    const gate = resolveChapterDocument(docJson({}, [HEADING, BROKEN_FILL]))
    expect(replacedBlockCounts(gate)).toEqual({ unsupported: 0, broken: 1 })
  })

  it('counts nothing and logs nothing when no block is replaced', () => {
    const gate = resolveChapterDocument(docJson({}, [HEADING]))
    expect(replacedBlockCounts(gate)).toEqual({ unsupported: 0, broken: 0 })
    const log = fakeLogger()
    createReplacedBlocksReporter(log.logger)('ch-1', 'rev-1', gate)
    expect(log.warn).not.toHaveBeenCalled()
  })

  it('logs one warning per revision with ids, kinds and issue paths but no book text', () => {
    const gate = resolveChapterDocument(docJson({}, [HEADING, BROKEN_FILL, { blockId: 'b-3', kind: 'future-widget', payload: { text: '비밀 문장' } }]))
    const log = fakeLogger()
    const report = createReplacedBlocksReporter(log.logger)
    report('ch-1', 'rev-4', gate)
    report('ch-1', 'rev-4', gate)
    expect(log.warn).toHaveBeenCalledTimes(1)
    const [message, details] = log.warn.mock.calls[0] ?? []
    expect(message).toBe('replaced blocks chapter=ch-1 revision=rev-4 count=2')
    expect(details).toEqual({
      chapterId: 'ch-1',
      revisionId: 'rev-4',
      count: 2,
      blocks: [
        { blockId: 'u10-p225-q1', kind: 'exercise-fill', known: true, path: 'pages.0.blocks.1.payload.items.0.promptBefore' },
        { blockId: 'b-3', kind: 'future-widget', known: false, path: 'pages.0.blocks.2.kind' },
      ],
    })
    const logged = JSON.stringify(log.warn.mock.calls)
    for (const text of ['할아버지', '비밀 문장', '우리 가족', 'needs promptBefore']) expect(logged).not.toContain(text)
    report('ch-1', 'rev-5', gate)
    expect(log.warn).toHaveBeenCalledTimes(2)
  })

  it('keeps at most 10 blocks in the details and never throws when logging fails', () => {
    const blocks = Array.from({ length: 12 }, (_, idx) => ({ blockId: `x-${String(idx)}`, kind: 'future-widget', payload: {} }))
    const gate = resolveChapterDocument(docJson({}, blocks))
    const log = fakeLogger()
    createReplacedBlocksReporter(log.logger)('ch-2', 'rev-1', gate)
    const details = log.warn.mock.calls[0]?.[1] as { count: number; blocks: unknown[] }
    expect(details.count).toBe(12)
    expect(details.blocks).toHaveLength(10)
    const throwing = fakeLogger()
    throwing.warn.mockImplementation(() => {
      throw new Error('sink down')
    })
    expect(() => createReplacedBlocksReporter(throwing.logger)('ch-2', 'rev-1', gate)).not.toThrow()
  })
})
