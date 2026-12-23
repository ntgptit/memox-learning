// @vitest-environment jsdom
import { EbookChapterRenderer, type EbookRuntimeHost } from '@memox/ebook-templates/renderer'
import type { EbookChapterDocument } from '@memox/ebook-templates/schema'
import { act, render, renderHook, waitFor } from '@testing-library/react'
import { createElement } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { LocalDatabase } from '@/infrastructure/powersync/use-local-database'

import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'
import { saveEbookReadingAnchor } from '../data/ebook-repository'
import type { EbookChapterProgress } from '../domain/ebook-models'

import { useEbookReadingAnchor } from './use-ebook-reading-anchor'

const MULTI_PAGE_DOC: EbookChapterDocument = {
  schemaVersion: 1,
  templateKey: 'korean-general/book-1',
  pages: [
    {
      pageId: 'p1',
      pageOrder: 1,
      pageLabel: '31',
      pageKind: 'chapter-opener',
      blocks: [
        { blockId: 'b1', kind: 'section-heading', payload: { title: 'Unit 1', level: 1 } },
        { blockId: 'b2', kind: 'page-note', payload: { tone: 'info', title: 'Goals', body: 'Intro' } },
      ],
    },
    {
      pageId: 'p2',
      pageOrder: 2,
      pageLabel: '32',
      pageKind: 'vocab-page',
      blocks: [
        { blockId: 'b3', kind: 'section-heading', payload: { title: 'Vocab', level: 2 } },
        { blockId: 'b4', kind: 'divider', payload: { style: 'solid' } },
      ],
    },
  ],
}

function createMockDb(): LocalDatabase & SqliteTestDatabase {
  const db = new SqliteTestDatabase(localSchemaSql())
  return Object.assign(db, {
    onChangeWithCallback: () => () => undefined,
  }) as unknown as LocalDatabase & SqliteTestDatabase
}

function createBlockEl(blockId: string, top: number, bottom: number): HTMLDivElement {
  const el = window.document.createElement('div')
  el.setAttribute('data-block', blockId)
  const height = Math.max(0, bottom - top)
  el.getBoundingClientRect = () => ({
    top,
    bottom,
    left: 0,
    right: 300,
    width: 300,
    height,
    x: 0,
    y: top,
    toJSON: () => ({}),
  })
  return el
}

const initialInnerHeight = window.innerHeight
const initialScrollY = window.scrollY

afterEach(() => {
  window.document.body.innerHTML = ''
  Object.defineProperty(window, 'innerHeight', { configurable: true, writable: true, value: initialInnerHeight })
  Object.defineProperty(window, 'scrollY', { configurable: true, writable: true, value: initialScrollY })
  Object.defineProperty(window.document.documentElement, 'scrollHeight', { configurable: true, writable: true, value: 0 })
})

describe('useEbookReadingAnchor', () => {
  it('persists chapter and book progress on chapter open and scroll in default all-pages mode', async () => {
    const db = createMockDb()
    const el1 = window.document.createElement('div')
    el1.setAttribute('data-block', 'b1')
    el1.getBoundingClientRect = () => ({ top: -400, bottom: -200, left: 0, right: 300, width: 300, height: 200, x: 0, y: -400, toJSON: () => ({}) })

    const el3 = window.document.createElement('div')
    el3.setAttribute('data-block', 'b3')
    el3.getBoundingClientRect = () => ({ top: 80, bottom: 280, left: 0, right: 300, width: 300, height: 200, x: 0, y: 80, toJSON: () => ({}) })

    window.document.body.append(el1, el3)

    const { unmount } = renderHook(() =>
      useEbookReadingAnchor({
        database: db,
        userId: 'user-1',
        ebookId: 'eb-1',
        chapterId: 'ch-1',
        revisionId: 'rev-1',
        document: MULTI_PAGE_DOC,
        savedProgress: null,
        scrollDebounceMs: 10,
      }),
    )

    await waitFor(async () => {
      const chapterRow = await db.getOptional<{ page_id: string; block_id: string; completion_pct: number }>(
        'SELECT page_id, block_id, completion_pct FROM user_ebook_chapter_progress WHERE chapter_id = ?',
        ['ch-1'],
      )
      expect(chapterRow).toEqual({ page_id: 'p1', block_id: 'b1', completion_pct: 25 })
    })

    act(() => {
      window.document.dispatchEvent(new Event('scroll'))
    })

    await waitFor(async () => {
      const chapterRow = await db.getOptional<{ page_id: string; block_id: string; block_position: number; completion_pct: number }>(
        'SELECT page_id, block_id, block_position, completion_pct FROM user_ebook_chapter_progress WHERE chapter_id = ?',
        ['ch-1'],
      )
      expect(chapterRow).toEqual({ page_id: 'p2', block_id: 'b3', block_position: 2, completion_pct: 75 })

      const bookRow = await db.getOptional<{ chapter_id: string; page_id: string; block_id: string }>(
        'SELECT chapter_id, page_id, block_id FROM user_ebook_book_progress WHERE ebook_id = ?',
        ['eb-1'],
      )
      expect(bookRow).toEqual({ chapter_id: 'ch-1', page_id: 'p2', block_id: 'b3' })
    })

    unmount()
  })

  it('waits until the saved target block mounts in the DOM before marking anchor restoration complete', async () => {
    const db = createMockDb()
    const scrollIntoView = vi.fn()

    const { unmount } = renderHook(() =>
      useEbookReadingAnchor({
        database: db,
        userId: 'user-1',
        ebookId: 'eb-1',
        chapterId: 'ch-1',
        revisionId: 'rev-1',
        document: MULTI_PAGE_DOC,
        savedProgress: {
          chapterId: 'ch-1',
          revisionId: 'rev-1',
          pageId: 'p2',
          blockId: 'b3',
          charOffset: 0,
          blockPosition: 2,
          completionPct: 75,
          readAt: '2026-12-15T00:00:00.000Z',
        },
        scrollDebounceMs: 10,
      }),
    )

    expect(scrollIntoView).not.toHaveBeenCalled()

    const delayedBlock = window.document.createElement('div')
    delayedBlock.setAttribute('data-block', 'b3')
    delayedBlock.scrollIntoView = scrollIntoView
    act(() => {
      window.document.body.append(delayedBlock)
    })

    await waitFor(() => {
      expect(scrollIntoView).toHaveBeenCalledWith({ block: 'start' })
    })

    unmount()
  })

  it('reaches 100% completion when the last block fits inside the viewport even if its top stays below the 160px anchor line', async () => {
    const db = createMockDb()
    Object.defineProperty(window, 'innerHeight', { configurable: true, writable: true, value: 800 })
    window.document.body.append(
      createBlockEl('b1', -600, -400),
      createBlockEl('b2', -380, -180),
      createBlockEl('b3', 100, 320),
      createBlockEl('b4', 340, 520),
    )

    const { unmount } = renderHook(() =>
      useEbookReadingAnchor({
        database: db,
        userId: 'user-1',
        ebookId: 'eb-1',
        chapterId: 'ch-1',
        revisionId: 'rev-1',
        document: MULTI_PAGE_DOC,
        savedProgress: null,
        scrollDebounceMs: 10,
      }),
    )

    act(() => {
      window.document.dispatchEvent(new Event('scroll'))
    })

    await waitFor(async () => {
      const chapterRow = await db.getOptional<{ page_id: string; block_id: string; block_position: number; completion_pct: number }>(
        'SELECT page_id, block_id, block_position, completion_pct FROM user_ebook_chapter_progress WHERE chapter_id = ?',
        ['ch-1'],
      )
      expect(chapterRow).toEqual({ page_id: 'p2', block_id: 'b4', block_position: 3, completion_pct: 100 })
    })

    unmount()
  })

  it('reaches 100% completion when scrolled to the document bottom with the last block mounted', async () => {
    const db = createMockDb()
    Object.defineProperty(window, 'innerHeight', { configurable: true, writable: true, value: 800 })
    Object.defineProperty(window, 'scrollY', { configurable: true, writable: true, value: 1200 })
    Object.defineProperty(window.document.documentElement, 'scrollHeight', { configurable: true, writable: true, value: 2002 })
    window.document.body.append(
      createBlockEl('b1', -900, -700),
      createBlockEl('b2', -680, -480),
      createBlockEl('b3', 120, 420),
      createBlockEl('b4', 440, 812),
    )

    const { unmount } = renderHook(() =>
      useEbookReadingAnchor({
        database: db,
        userId: 'user-1',
        ebookId: 'eb-1',
        chapterId: 'ch-1',
        revisionId: 'rev-1',
        document: MULTI_PAGE_DOC,
        savedProgress: null,
        scrollDebounceMs: 10,
      }),
    )

    act(() => {
      window.document.dispatchEvent(new Event('scroll'))
    })

    await waitFor(async () => {
      const chapterRow = await db.getOptional<{ page_id: string; block_id: string; block_position: number; completion_pct: number }>(
        'SELECT page_id, block_id, block_position, completion_pct FROM user_ebook_chapter_progress WHERE chapter_id = ?',
        ['ch-1'],
      )
      expect(chapterRow).toEqual({ page_id: 'p2', block_id: 'b4', block_position: 3, completion_pct: 100 })
    })

    unmount()
  })

  it('does not mark 100% when the last block is below the fold or not mounted in single-page mode', async () => {
    const db = createMockDb()
    Object.defineProperty(window, 'innerHeight', { configurable: true, writable: true, value: 800 })
    Object.defineProperty(window, 'scrollY', { configurable: true, writable: true, value: 1200 })
    Object.defineProperty(window.document.documentElement, 'scrollHeight', { configurable: true, writable: true, value: 2000 })
    window.document.body.append(
      createBlockEl('b1', -200, 0),
      createBlockEl('b2', 80, 300),
    )

    const { unmount } = renderHook(() =>
      useEbookReadingAnchor({
        database: db,
        userId: 'user-1',
        ebookId: 'eb-1',
        chapterId: 'ch-1',
        revisionId: 'rev-1',
        document: MULTI_PAGE_DOC,
        savedProgress: null,
        scrollDebounceMs: 10,
      }),
    )

    act(() => {
      window.document.dispatchEvent(new Event('scroll'))
    })

    await waitFor(async () => {
      const chapterRow = await db.getOptional<{ page_id: string; block_id: string; block_position: number; completion_pct: number }>(
        'SELECT page_id, block_id, block_position, completion_pct FROM user_ebook_chapter_progress WHERE chapter_id = ?',
        ['ch-1'],
      )
      expect(chapterRow).toEqual({ page_id: 'p1', block_id: 'b2', block_position: 1, completion_pct: 50 })
    })

    unmount()
  })

  it('does not jump to 100% mid-chapter while the last block is still below the viewport', async () => {
    const db = createMockDb()
    Object.defineProperty(window, 'innerHeight', { configurable: true, writable: true, value: 800 })
    Object.defineProperty(window, 'scrollY', { configurable: true, writable: true, value: 400 })
    Object.defineProperty(window.document.documentElement, 'scrollHeight', { configurable: true, writable: true, value: 2400 })
    window.document.body.append(
      createBlockEl('b1', -200, 0),
      createBlockEl('b2', 90, 320),
      createBlockEl('b3', 340, 620),
      createBlockEl('b4', 920, 1120),
    )

    const { unmount } = renderHook(() =>
      useEbookReadingAnchor({
        database: db,
        userId: 'user-1',
        ebookId: 'eb-1',
        chapterId: 'ch-1',
        revisionId: 'rev-1',
        document: MULTI_PAGE_DOC,
        savedProgress: null,
        scrollDebounceMs: 10,
      }),
    )

    act(() => {
      window.document.dispatchEvent(new Event('scroll'))
    })

    await waitFor(async () => {
      const chapterRow = await db.getOptional<{ page_id: string; block_id: string; block_position: number; completion_pct: number }>(
        'SELECT page_id, block_id, block_position, completion_pct FROM user_ebook_chapter_progress WHERE chapter_id = ?',
        ['ch-1'],
      )
      expect(chapterRow).toEqual({ page_id: 'p1', block_id: 'b2', block_position: 1, completion_pct: 50 })
    })

    unmount()
  })

  it('does not overwrite saved reading anchor with page 1 when leaving or hiding before a late block mounts', async () => {
    const db = createMockDb()
    await saveEbookReadingAnchor(db, {
      userId: 'user-1',
      ebookId: 'eb-1',
      chapterId: 'ch-1',
      revisionId: 'rev-1',
      pageId: 'p2',
      blockId: 'b4',
      charOffset: 0,
      blockPosition: 3,
      completionPct: 100,
    })

    window.document.body.append(createBlockEl('b1', 40, 220))

    const savedProgress: EbookChapterProgress = {
      chapterId: 'ch-1',
      revisionId: 'rev-1',
      pageId: 'p2',
      blockId: 'b4',
      charOffset: 0,
      blockPosition: 3,
      completionPct: 100,
      readAt: null,
    }

    const { unmount } = renderHook(() =>
      useEbookReadingAnchor({
        database: db,
        userId: 'user-1',
        ebookId: 'eb-1',
        chapterId: 'ch-1',
        revisionId: 'rev-1',
        document: MULTI_PAGE_DOC,
        savedProgress,
        scrollDebounceMs: 10,
      }),
    )

    act(() => {
      window.dispatchEvent(new Event('pagehide'))
    })
    unmount()

    await new Promise((resolve) => setTimeout(resolve, 60))
    const chapterRow = await db.getOptional<{ page_id: string; block_id: string; block_position: number; completion_pct: number }>(
      'SELECT page_id, block_id, block_position, completion_pct FROM user_ebook_chapter_progress WHERE chapter_id = ?',
      ['ch-1'],
    )
    expect(chapterRow?.block_id).toBe('b4')
    expect(chapterRow?.page_id).toBe('p2')
  })

  it('mounts through saved target page immediately under progressiveMount and preserves anchor on leave', async () => {
    const db = createMockDb()
    const longDoc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-general/book-1',
      pages: Array.from({ length: 20 }, (_, i) => ({
        pageId: `lp-${String(i + 1)}`,
        pageOrder: i + 1,
        pageLabel: String(i + 1),
        pageKind: 'lesson' as const,
        blocks: [{ blockId: `lb-${String(i + 1)}`, kind: 'page-note' as const, payload: { tone: 'info' as const, body: `P${String(i + 1)}` } }],
      })),
    }
    await saveEbookReadingAnchor(db, {
      userId: 'user-1',
      ebookId: 'eb-1',
      chapterId: 'ch-long',
      revisionId: 'rev-1',
      pageId: 'lp-14',
      blockId: 'lb-14',
      charOffset: 0,
      blockPosition: 13,
      completionPct: 70,
    })

    const savedProgress: EbookChapterProgress = {
      chapterId: 'ch-long',
      revisionId: 'rev-1',
      pageId: 'lp-14',
      blockId: 'lb-14',
      charOffset: 0,
      blockPosition: 13,
      completionPct: 70,
      readAt: null,
    }

    const host: EbookRuntimeHost = {
      sessionContext: { ebookId: 'eb-1', chapterId: 'ch-long', revisionId: 'rev-1' },
      t: (key) => key,
      controls: {
        Button: ({ children, onClick }) => createElement('button', { type: 'button', onClick }, children),
        Input: ({ value, onChange, ariaLabel }) => createElement('input', { value, 'aria-label': ariaLabel, onChange: (e: { target: { value: string } }) => onChange(e.target.value) }),
        Textarea: ({ value, onChange, ariaLabel }) => createElement('textarea', { value, 'aria-label': ariaLabel, onChange: (e: { target: { value: string } }) => onChange(e.target.value) }),
      },
      resolveMediaUrl: () => null,
      answers: {},
      onAnswerChange: () => {},
      onCheckBlock: () => {},
      onRequestResetBlock: () => {},
      savedVocabKeys: new Set(),
      onOpenVocab: () => {},
      onPlayAudio: () => {},
      audioState: { activeCueId: null, status: 'idle' },
      showTranslation: true,
      translationLang: 'en',
      translations: {},
    }

    function Harness() {
      const { initialTargetPageId } = useEbookReadingAnchor({
        database: db,
        userId: 'user-1',
        ebookId: 'eb-1',
        chapterId: 'ch-long',
        revisionId: 'rev-1',
        document: longDoc,
        savedProgress,
        scrollDebounceMs: 10,
      })
      return createElement(EbookChapterRenderer, {
        document: longDoc,
        host,
        volume: null,
        mode: 'reading',
        progressiveMount: true,
        initialTargetPageId,
      })
    }

    const view = render(createElement(Harness))
    expect(view.container.querySelector('[data-block="lb-14"]')).not.toBeNull()
    expect(view.container.querySelectorAll('[data-page-pending]').length).toBe(6)
    view.unmount()

    await new Promise((resolve) => setTimeout(resolve, 60))
    const chapterRow = await db.getOptional<{ page_id: string; block_id: string }>(
      'SELECT page_id, block_id FROM user_ebook_chapter_progress WHERE chapter_id = ?',
      ['ch-long'],
    )
    expect(chapterRow).toEqual({ page_id: 'lp-14', block_id: 'lb-14' })
  })
})
