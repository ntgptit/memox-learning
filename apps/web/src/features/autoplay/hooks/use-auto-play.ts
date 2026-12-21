import { useEffect, useRef, useState } from 'react'

import type { SessionCard } from '@/features/study'
import type { Speak } from '@/shared/lib/speech'

import { nextCardIndex } from '../domain/auto-play'

export interface UseAutoPlayOptions {
  cards: readonly SessionCard[]
  total: number
  complete: boolean
  paused: boolean
  pauseMs: number
  pauseBetweenCardsMs: number
  repeat: boolean
  speak: Speak
  startIndex?: number
  onShown?: (card: SessionCard) => void
  onPassedLast?: () => void
}

export interface AutoPlayView {
  index: number
  stalled?: { lang: string }
  finished: boolean
}

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) return resolve()
    const id = window.setTimeout(resolve, ms)
    signal.addEventListener('abort', () => {
      window.clearTimeout(id)
      resolve()
    })
  })
}

export function useAutoPlay({ cards, total, complete, paused, pauseMs, pauseBetweenCardsMs, repeat, speak, startIndex = 0, onShown, onPassedLast }: UseAutoPlayOptions): AutoPlayView {
  const [view, setView] = useState<AutoPlayView>({ index: startIndex, finished: false })
  const callbacks = useRef({ onShown, onPassedLast })
  useEffect(() => {
    callbacks.current = { onShown, onPassedLast }
  }, [onShown, onPassedLast])
  const pauses = useRef({ pauseMs, pauseBetweenCardsMs, repeat })
  useEffect(() => {
    pauses.current = { pauseMs, pauseBetweenCardsMs, repeat }
  }, [pauseMs, pauseBetweenCardsMs, repeat])
  const progress = useRef({ cards, total, complete })
  useEffect(() => {
    progress.current = { cards, total, complete }
  }, [cards, total, complete])
  const speakRef = useRef(speak)
  useEffect(() => {
    speakRef.current = speak
  }, [speak])

  const index = view.index
  useEffect(() => {
    if (paused || progress.current.cards.length === 0 || view.finished || view.stalled !== undefined) return
    const controller = new AbortController()
    const { signal } = controller
    let job: ReturnType<Speak> | null = null
    const say = async (text: string, lang: string): Promise<boolean> => {
      job = speakRef.current(text, lang)
      return (await job.outcome) !== 'error'
    }
    const run = async () => {
      let position: number | null = index
      while (!signal.aborted && position !== null) {
        const { cards: read, complete: allRead } = progress.current
        const card = read[position]
        if (card === undefined) {
          if (allRead) break
          await wait(100, signal)
          continue
        }
        setView({ index: position, finished: false })
        callbacks.current.onShown?.(card)
        const spoken = await say(card.front.text, card.front.lang)
        if (signal.aborted) return
        if (!spoken) return void setView({ index: position, finished: false, stalled: { lang: card.front.lang } })
        await wait(pauses.current.pauseMs, signal)
        await wait(pauses.current.pauseBetweenCardsMs, signal)
        if (signal.aborted) return
        const { total: all, complete: done, cards: now } = progress.current
        const next = nextCardIndex(position, done ? now.length : all, pauses.current.repeat)
        if (next === null || next <= position) callbacks.current.onPassedLast?.()
        position = next
      }
      if (!signal.aborted) setView((current) => ({ ...current, finished: true }))
    }
    void run()
    return () => {
      controller.abort()
      job?.cancel()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paused, view.finished, view.stalled])

  return view
}
