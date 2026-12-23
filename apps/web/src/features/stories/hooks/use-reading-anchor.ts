import { useCallback, useEffect, useRef, useState } from 'react'

import { appLifecycle } from '@/infrastructure/capacitor/app-lifecycle'
import { createLogger } from '@/shared/logging/logger'

import { advancePosition, chapterRatio, hasReadEnough, isChapterFinished, READ_DWELL_MS, resumeAnchor, type AnchorBlock, type ResumeAnchor } from '../domain/reading-anchor'
import type { ReadingPosition } from '../domain/reading-position'

import { lastBlockShown, readAnchor, scrollToAnchor } from './reading-anchor-dom'

const log = createLogger('story-reading')

export const SAVE_DELAY_MS = 2000

export const OWN_SCROLL_MS = 100

export const SCROLLING_MS = 150

export const SCROLL_INPUT_MS = 1000

const SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '])

function isScrollInput(event: Event): boolean {
  if (event.type === 'wheel' || event.type === 'touchmove') return true
  if (event.type === 'pointerdown') return event.target === document.documentElement
  if (!(event instanceof KeyboardEvent) || !SCROLL_KEYS.has(event.key)) return false
  const target = event.target
  return !(target instanceof HTMLElement) || target.closest('input, textarea, select, button, [contenteditable="true"], [role="slider"]') === null
}

const SCROLL_INPUTS = ['wheel', 'touchmove', 'keydown', 'pointerdown'] as const

export interface ReadingAnchorInput {
  chapterId: string
  blocks: readonly AnchorBlock[] | null
  position: ReadingPosition
  save: (position: ReadingPosition) => Promise<void>
}

export interface ReadingAnchor {
  resumed: boolean
  resumedBlockId: string | null
  progress: number
  startOver: () => void
  jumpTo: (blockId: string) => void
}

interface Session {
  line: ResumeAnchor | null
  anchor: ResumeAnchor | null
  scrollInputAt: number
  scrolled: boolean
  finished: boolean
  startedAt: number
  ownScrollAt: number
  userScrollAt: number
}

const fontsReady = (): Promise<unknown> => (typeof document.fonts === 'object' && document.fonts !== null ? document.fonts.ready : Promise.resolve())

function samePlace(a: ReadingPosition, b: ReadingPosition): boolean {
  return a.chapterId === b.chapterId && a.paragraphId === b.paragraphId && a.charOffset === b.charOffset && a.readChapterIds.length === b.readChapterIds.length
}

function liveAnchor(blocks: readonly AnchorBlock[]): ResumeAnchor | null {
  if (lastBlockShown(blocks)) return { index: blocks.length - 1, charOffset: (blocks[blocks.length - 1] as AnchorBlock).length }
  return readAnchor(blocks)
}

function useStableBlocks(blocks: readonly AnchorBlock[] | null): readonly AnchorBlock[] | null {
  const key = blocks === null ? null : blocks.map((block) => `${block.id}:${block.position}:${block.length}`).join('\n')
  const [stable, setStable] = useState({ key, blocks })
  if (stable.key !== key) setStable({ key, blocks })
  return stable.key === key ? stable.blocks : blocks
}

export function useReadingAnchor({ chapterId, blocks: drawnBlocks, position, save }: ReadingAnchorInput): ReadingAnchor {
  const blocks = useStableBlocks(drawnBlocks)
  const latest = useRef({ position, save })
  useEffect(() => {
    latest.current = { position, save }
  }, [position, save])

  const session = useRef<Session>({ line: null, anchor: null, scrollInputAt: 0, scrolled: false, finished: false, startedAt: 0, ownScrollAt: 0, userScrollAt: 0 })
  const [resumedAnchor, setResumedAnchor] = useState<ResumeAnchor | null>(null)
  const [progress, setProgress] = useState(0)

  const restoredFor = useRef<string | null>(null)
  useEffect(() => {
    if (blocks === null || blocks.length === 0 || restoredFor.current === chapterId || session.current.scrolled) return
    const saved = latest.current.position
    if (saved.chapterId !== chapterId || saved.paragraphId === null) {
      restoredFor.current = chapterId
      return
    }
    const anchor = resumeAnchor(saved, blocks)
    if (anchor.index === 0 && anchor.charOffset === 0) {
      restoredFor.current = chapterId
      return
    }
    session.current.line = anchor
    session.current.anchor = anchor
    const run = { cancelled: false }
    void fontsReady().then(() => {
      if (run.cancelled || session.current.line !== anchor) return
      restoredFor.current = chapterId
      session.current.ownScrollAt = Date.now()
      scrollToAnchor(blocks, anchor)
      setResumedAnchor(anchor)
    })
    return () => {
      run.cancelled = true
    }
  }, [blocks, chapterId])

  useEffect(() => {
    if (blocks === null || blocks.length === 0) return
    const state = session.current
    state.startedAt = Date.now()
    state.scrolled = false
    state.finished = false
    const timers: { save: ReturnType<typeof setTimeout> | null; frame: number | null } = { save: null, frame: null }

    const write = () => {
      if (timers.save !== null) clearTimeout(timers.save)
      timers.save = null
      if (!hasReadEnough({ scrolled: state.scrolled, dwellMs: Date.now() - state.startedAt })) return
      const anchor = liveAnchor(blocks) ?? state.anchor
      if (anchor === null) return
      state.anchor = anchor
      const current = latest.current.position
      const next = advancePosition(current, chapterId, blocks, anchor.index, anchor.charOffset, new Date().toISOString(), state.finished)
      if (samePlace(current, next)) return
      latest.current = { ...latest.current, position: next }
      latest.current.save(next).catch((error: unknown) => log.warn('saving the reading position failed', error))
    }
    const measure = () => {
      timers.frame = null
      const anchor = liveAnchor(blocks)
      if (anchor === null) return
      state.anchor = anchor
      setProgress(chapterRatio(blocks, anchor.index, anchor.charOffset))
    }
    const keepLine = () => {
      if (state.line === null || Date.now() - state.userScrollAt < SCROLLING_MS) return
      state.ownScrollAt = Date.now()
      scrollToAnchor(blocks, state.line)
    }
    const onInput = (event: Event) => {
      if (isScrollInput(event)) state.scrollInputAt = Date.now()
    }
    const onScroll = () => {
      const now = Date.now()
      const byLearner = now - state.scrollInputAt < SCROLL_INPUT_MS || (state.userScrollAt > 0 && now - state.userScrollAt < SCROLLING_MS)
      if (byLearner && now - state.ownScrollAt >= OWN_SCROLL_MS) {
        state.userScrollAt = now
        state.line = readAnchor(blocks)
        state.anchor = liveAnchor(blocks) ?? state.anchor
        state.scrolled = true
        if (state.anchor !== null && !latest.current.position.readChapterIds.includes(chapterId) && isChapterFinished(blocks, state.anchor.index, state.anchor.charOffset)) {
          state.finished = true
          write()
        }
      }
      if (timers.frame === null && typeof requestAnimationFrame === 'function') timers.frame = requestAnimationFrame(measure)
      if (!state.scrolled) return
      if (timers.save !== null) clearTimeout(timers.save)
      timers.save = setTimeout(write, SAVE_DELAY_MS)
    }
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') write()
    }

    const dwellTimer = setTimeout(write, READ_DWELL_MS)
    const root = document.documentElement
    const browserAnchoring = root.style.overflowAnchor
    root.style.overflowAnchor = 'none'
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(keepLine) : null
    observer?.observe(root)
    for (const input of SCROLL_INPUTS) window.addEventListener(input, onInput, { capture: true, passive: true })
    document.addEventListener('scroll', onScroll, { capture: true, passive: true })
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', write)
    const stopLifecycle = appLifecycle.onActiveChange((active) => {
      if (!active) write()
    })
    return () => {
      for (const input of SCROLL_INPUTS) window.removeEventListener(input, onInput, { capture: true })
      document.removeEventListener('scroll', onScroll, { capture: true })
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', write)
      stopLifecycle()
      clearTimeout(dwellTimer)
      observer?.disconnect()
      root.style.overflowAnchor = browserAnchoring
      if (timers.frame !== null) cancelAnimationFrame(timers.frame)
      write()
    }
  }, [blocks, chapterId])

  const startOver = useCallback(() => {
    session.current.line = { index: 0, charOffset: 0 }
    session.current.anchor = { index: 0, charOffset: 0 }
    session.current.ownScrollAt = Date.now()
    session.current.scrolled = false
    session.current.startedAt = Date.now()
    setResumedAnchor(null)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [])

  const jumpTo = useCallback(
    (blockId: string) => {
      if (blocks === null) return
      const index = blocks.findIndex((block) => block.id === blockId)
      if (index === -1) return
      const target: ResumeAnchor = { index, charOffset: 0 }
      session.current.line = target
      session.current.anchor = target
      session.current.ownScrollAt = Date.now()
      setResumedAnchor(null)
      setProgress(chapterRatio(blocks, index, 0))
      scrollToAnchor(blocks, target)
    },
    [blocks],
  )

  const resumedBlockId = resumedAnchor === null || blocks === null ? null : (blocks[resumedAnchor.index]?.id ?? null)
  return { resumed: resumedAnchor !== null, resumedBlockId, progress, startOver, jumpTo }
}
