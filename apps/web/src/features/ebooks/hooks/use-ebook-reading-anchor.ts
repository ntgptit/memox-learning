import type { EbookChapterDocument } from '@memox/ebook-templates/schema'
import { useCallback, useEffect, useMemo, useRef } from 'react'

import type { LocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { createLogger } from '@/shared/logging/logger'

import { saveEbookReadingAnchor } from '../data/ebook-repository'
import type { EbookChapterProgress } from '../domain/ebook-models'
import { computeChapterCompletion } from '../domain/ebook-progress'
import {
  collectDocumentBlocks,
  resolveReadingAnchor,
  type DocumentBlockSlot,
} from '../domain/reading-anchor'

const log = createLogger('ebook-reading-anchor')
const DEFAULT_SCROLL_DEBOUNCE_MS = 400
const VIEWPORT_TOP_ANCHOR_PX = 160
const VIEWPORT_BOTTOM_TOLERANCE_PX = 4

function isMeasuredRect(rect: DOMRect): boolean {
  return !(rect.height === 0 && rect.top === 0 && rect.bottom === 0)
}

function isAtDocumentBottom(viewportHeight: number): boolean {
  const root = window.document.documentElement
  if (root === null || viewportHeight <= 0) return false
  const scrollHeight = root.scrollHeight
  return scrollHeight > viewportHeight && window.scrollY + viewportHeight >= scrollHeight - VIEWPORT_BOTTOM_TOLERANCE_PX
}

function isLastBlockReached(lastSlot: DocumentBlockSlot): boolean {
  const lastElement = window.document.querySelector(`[data-block="${lastSlot.blockId}"]`)
  if (lastElement === null) return false
  const lastRect = lastElement.getBoundingClientRect()
  if (!isMeasuredRect(lastRect)) return false
  const viewportHeight = window.innerHeight
  if (viewportHeight <= 0) return false
  return lastRect.bottom <= viewportHeight + VIEWPORT_BOTTOM_TOLERANCE_PX || isAtDocumentBottom(viewportHeight)
}

function detectVisibleBlockSlot(blocks: readonly DocumentBlockSlot[]): DocumentBlockSlot | null {
  if (blocks.length === 0 || typeof window === 'undefined') return blocks[0] ?? null
  const lastSlot = blocks[blocks.length - 1]
  if (lastSlot !== undefined && isLastBlockReached(lastSlot)) return lastSlot
  let best: DocumentBlockSlot | null = null
  let sawMeasuredRect = false

  for (const slot of blocks) {
    const element = window.document.querySelector(`[data-block="${slot.blockId}"]`)
    if (element === null) continue
    const rect = element.getBoundingClientRect()
    if (!isMeasuredRect(rect)) continue
    sawMeasuredRect = true
    if (rect.top <= VIEWPORT_TOP_ANCHOR_PX) {
      best = slot
    } else if (best === null && rect.bottom > 0) {
      best = slot
      break
    } else {
      break
    }
  }

  if (!sawMeasuredRect) return null
  return best ?? blocks[0] ?? null
}

interface ChapterAnchorTarget {
  database: LocalDatabase | null
  userId: string | null
  ebookId: string
  chapterId: string
  revisionId: string | null
  blocks: readonly DocumentBlockSlot[]
}

export interface UseEbookReadingAnchorOptions {
  database: LocalDatabase | null
  userId: string | null
  ebookId: string
  chapterId: string
  revisionId: string | null
  document: EbookChapterDocument | null
  savedProgress: EbookChapterProgress | null
  scrollDebounceMs?: number
}

export interface UseEbookReadingAnchorResult {
  persistPageAnchor: (pageId: string | null) => void
  initialTargetPageId: string | null
}

export function useEbookReadingAnchor({
  database,
  userId,
  ebookId,
  chapterId,
  revisionId,
  document,
  savedProgress,
  scrollDebounceMs = DEFAULT_SCROLL_DEBOUNCE_MS,
}: UseEbookReadingAnchorOptions): UseEbookReadingAnchorResult {
  const blocks = useMemo(() => (document === null ? [] : collectDocumentBlocks(document)), [document])
  const initialTargetPageId = useMemo(
    () => (document === null ? null : (resolveReadingAnchor(document, savedProgress)?.pageId ?? null)),
    [document, savedProgress],
  )
  const restoredKeyRef = useRef<string | null>(null)
  const lastSavedKeyRef = useRef<string | null>(null)
  const highestPctByChapterRef = useRef<Map<string, number>>(new Map())
  const activeSlotByChapterRef = useRef<Map<string, DocumentBlockSlot>>(new Map())
  const saveChainRef = useRef<Promise<void>>(Promise.resolve())

  useEffect(() => {
    if (document === null || savedProgress === null) return
    const current = highestPctByChapterRef.current.get(chapterId) ?? 0
    if (savedProgress.completionPct > current) {
      highestPctByChapterRef.current.set(chapterId, savedProgress.completionPct)
    }
  }, [chapterId, document, savedProgress])

  const persistSlotFor = useCallback((target: ChapterAnchorTarget, slot: DocumentBlockSlot, charOffset = 0) => {
    if (target.database === null || target.userId === null || target.blocks.length === 0) return
    const previousPct = highestPctByChapterRef.current.get(target.chapterId) ?? 0
    const completionPct = computeChapterCompletion(slot.blockPosition, target.blocks.length, previousPct)
    highestPctByChapterRef.current.set(target.chapterId, completionPct)
    const dedupeKey = `${target.chapterId}:${slot.pageId}:${slot.blockId}:${String(charOffset)}:${String(completionPct)}`
    if (lastSavedKeyRef.current === dedupeKey) return
    lastSavedKeyRef.current = dedupeKey
    activeSlotByChapterRef.current.set(target.chapterId, slot)

    const db = target.database
    const uid = target.userId
    const bid = target.ebookId
    const cid = target.chapterId
    const rid = target.revisionId

    saveChainRef.current = saveChainRef.current
      .catch(() => undefined)
      .then(() =>
        saveEbookReadingAnchor(db, {
          userId: uid,
          ebookId: bid,
          chapterId: cid,
          revisionId: rid,
          pageId: slot.pageId,
          blockId: slot.blockId,
          charOffset,
          blockPosition: slot.blockPosition,
          completionPct,
        }),
      )
      .catch((error: unknown) => {
        if (lastSavedKeyRef.current === dedupeKey) lastSavedKeyRef.current = null
        log.warn('saving ebook reading anchor failed', {
          error: error instanceof Error ? error.message : String(error),
        })
      })
  }, [])

  useEffect(() => {
    if (document === null || blocks.length === 0) return
    const chapterKey = `${chapterId}:${revisionId ?? ''}`
    if (restoredKeyRef.current === chapterKey) return

    const resolved = resolveReadingAnchor(document, savedProgress)
    if (resolved === null) return
    const initialSlot = blocks[resolved.blockPosition] ?? blocks[0]
    if (initialSlot === undefined) return

    const finalizeRestore = (targetElement: Element | null) => {
      if (restoredKeyRef.current === chapterKey) return
      if (targetElement !== null && 'scrollIntoView' in targetElement && typeof targetElement.scrollIntoView === 'function') {
        targetElement.scrollIntoView({ block: 'start' })
      }
      restoredKeyRef.current = chapterKey
      lastSavedKeyRef.current = null
      highestPctByChapterRef.current.set(chapterId, savedProgress?.completionPct ?? 0)
      activeSlotByChapterRef.current.set(chapterId, initialSlot)
      persistSlotFor({ database, userId, ebookId, chapterId, revisionId, blocks }, initialSlot, resolved.charOffset)
    }

    if (resolved.blockPosition === 0 || typeof window === 'undefined') {
      finalizeRestore(null)
      return
    }

    const immediateElement = window.document.querySelector(`[data-block="${resolved.blockId}"]`)
    if (immediateElement !== null) {
      finalizeRestore(immediateElement)
      return
    }

    let rafId: number | null = null
    const tryFindAndRestore = (): boolean => {
      const element = window.document.querySelector(`[data-block="${resolved.blockId}"]`)
      if (element === null) return false
      finalizeRestore(element)
      return true
    }

    const observer =
      typeof MutationObserver !== 'undefined' && window.document.body !== null
        ? new MutationObserver(() => {
            if (tryFindAndRestore()) observer?.disconnect()
          })
        : null

    observer?.observe(window.document.body, { childList: true, subtree: true })

    if (typeof window.requestAnimationFrame === 'function') {
      rafId = window.requestAnimationFrame(() => {
        if (tryFindAndRestore()) observer?.disconnect()
      })
    }

    return () => {
      observer?.disconnect()
      if (rafId !== null && typeof window.cancelAnimationFrame === 'function') {
        window.cancelAnimationFrame(rafId)
      }
    }
  }, [blocks, chapterId, database, document, ebookId, persistSlotFor, revisionId, savedProgress, userId])

  useEffect(() => {
    if (document === null || blocks.length === 0 || typeof window === 'undefined') return
    const chapterKey = `${chapterId}:${revisionId ?? ''}`
    const target: ChapterAnchorTarget = { database, userId, ebookId, chapterId, revisionId, blocks }
    const timers: { save: ReturnType<typeof setTimeout> | null } = { save: null }

    const flushVisible = () => {
      if (timers.save !== null) {
        clearTimeout(timers.save)
        timers.save = null
      }
      if (restoredKeyRef.current !== chapterKey) return
      const visible =
        detectVisibleBlockSlot(target.blocks) ??
        activeSlotByChapterRef.current.get(target.chapterId) ??
        target.blocks[0]
      if (visible !== undefined && visible !== null) {
        persistSlotFor(target, visible, 0)
      }
    }

    const onScroll = () => {
      if (restoredKeyRef.current !== chapterKey) return
      const visible = detectVisibleBlockSlot(target.blocks)
      if (visible !== null) activeSlotByChapterRef.current.set(target.chapterId, visible)
      if (timers.save !== null) clearTimeout(timers.save)
      timers.save = setTimeout(flushVisible, scrollDebounceMs)
    }

    const onVisibilityChange = () => {
      if (window.document.visibilityState === 'hidden') flushVisible()
    }

    window.document.addEventListener('scroll', onScroll, { capture: true, passive: true })
    window.document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('pagehide', flushVisible)

    return () => {
      window.document.removeEventListener('scroll', onScroll, { capture: true })
      window.document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('pagehide', flushVisible)
      flushVisible()
    }
  }, [blocks, chapterId, database, document, ebookId, persistSlotFor, revisionId, scrollDebounceMs, userId])

  const persistPageAnchor = useCallback(
    (pageId: string | null) => {
      if (document === null || blocks.length === 0) return
      const target = pageId === null ? blocks[0] : (blocks.find((slot) => slot.pageId === pageId) ?? blocks[0])
      if (target !== undefined) {
        persistSlotFor({ database, userId, ebookId, chapterId, revisionId, blocks }, target, 0)
      }
    },
    [blocks, chapterId, database, document, ebookId, persistSlotFor, revisionId, userId],
  )

  return { persistPageAnchor, initialTargetPageId }
}
