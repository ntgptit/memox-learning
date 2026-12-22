import { ChevronRightIcon } from 'lucide-react'
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'

import { Button } from '@/components/ui/button'
import { useT } from '@/shared/hooks/use-t'
import { ActionGroup } from '@/shared/ui'

import type { createWheelPager } from '../hooks/wheel-pager'

import type { SessionCard } from '../domain/session-card'
import { GameCard, GameCardMeaning, GameCardWord } from './game-card'
import { KeyHints } from './key-hints'
import { isListenKey, useSessionKeys } from './use-session-keys'

export interface ReviewStepProps {
  card: SessionCard
  deckName: string | null
  position: string
  canGoBack: boolean
  onBack: () => void
  onNext: () => void
  onSpeak?: (() => void) | undefined
  note?: string | undefined
  onEdit?: (() => void) | undefined
  wheelPager?: typeof createWheelPager | undefined
}

const FLICK_PX_PER_MS = 0.5
const FLICK_MIN_PX = 30
const TILT_PX_PER_DEG = 40

function useSwipe(onLeft: () => void, onRight: (() => void) | null) {
  const [dx, setDx] = useState(0)
  const start = useRef<{ x: number; y: number; at: number; id: number } | null>(null)
  const last = useRef<{ x: number; at: number }>({ x: 0, at: 0 })
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return
    start.current = { x: event.clientX, y: event.clientY, at: event.timeStamp, id: event.pointerId }
    event.currentTarget.setPointerCapture?.(event.pointerId)
    last.current = { x: event.clientX, at: event.timeStamp }
  }
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const from = start.current
    if (from === null || event.pointerId !== from.id) return
    const moved = event.clientX - from.x
    setDx(moved > 0 && onRight === null ? moved / 4 : moved)
    last.current = { x: event.clientX, at: event.timeStamp }
  }
  const end = (event: PointerEvent<HTMLDivElement>) => {
    const from = start.current
    start.current = null
    setDx(0)
    if (from === null || event.pointerId !== from.id) return
    const moved = event.clientX - from.x
    const width = event.currentTarget.clientWidth || 1
    const elapsed = Math.max(1, event.timeStamp - from.at)
    const fast = Math.abs(moved) >= FLICK_MIN_PX && Math.abs(moved) / elapsed >= FLICK_PX_PER_MS
    if (Math.abs(moved) < width / 2 && !fast) return
    if (moved < 0) onLeft()
    else onRight?.()
  }
  return { dx, handlers: { onPointerDown, onPointerMove, onPointerUp: end, onPointerCancel: () => ((start.current = null), setDx(0)) } }
}

function useWheelPaging(makePager: typeof createWheelPager | undefined, onStep: (step: 1 | -1) => void) {
  const area = useRef<HTMLDivElement>(null)
  const latest = useRef(onStep)
  useEffect(() => {
    latest.current = onStep
  })
  useEffect(() => {
    const root = area.current
    if (root === null || makePager === undefined) return
    const pager = makePager({ pageHeight: window.innerHeight })
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey || event.metaKey) return
      const step = pager.feed({ deltaX: event.deltaX, deltaY: event.deltaY, deltaMode: event.deltaMode, now: event.timeStamp })
      if (event.deltaY !== 0 && Math.abs(event.deltaX) <= Math.abs(event.deltaY)) event.preventDefault()
      if (step !== 0) latest.current(step)
    }
    root.addEventListener('wheel', onWheel, { passive: false })
    return () => root.removeEventListener('wheel', onWheel)
  }, [makePager])
  return area
}

export function ReviewStep({ card, deckName, position, canGoBack, onBack, onNext, onSpeak, note, onEdit, wheelPager }: ReviewStepProps) {
  const t = useT()
  const swipe = useSwipe(onNext, canGoBack ? onBack : null)
  const wheelArea = useWheelPaging(wheelPager, (step) => (step === 1 ? onNext() : canGoBack && onBack()))
  useSessionKeys((event) => {
    if (event.key === 'ArrowRight') onNext()
    else if (event.key === 'ArrowLeft' && canGoBack) onBack()
    else if (onSpeak !== undefined && isListenKey(event)) onSpeak()
    else return false
    return true
  })

  return (
    <>
      <p data-part="focusmain/meta" className="text-muted-foreground type-label">{position}</p>
      <div
        ref={wheelArea}
        role="group"
        aria-roledescription={t('study.review.pagerRole')}
        aria-label={t('study.review.pagerName')}
        className="flex w-full translate-x-(--swipe-x) touch-pan-y justify-center select-none motion-safe:rotate-(--swipe-tilt)"
        style={swipe.dx === 0 ? undefined : ({ '--swipe-x': `${swipe.dx}px`, '--swipe-tilt': `${swipe.dx / TILT_PX_PER_DEG}deg` } as CSSProperties)}
        {...swipe.handlers}
      >
        <GameCard deckName={deckName} onSpeak={onSpeak} onEdit={onEdit}>
          <GameCardWord face={card.front} />
          <GameCardMeaning face={card.back} />
        </GameCard>
      </div>
      <ActionGroup data-part="focusmain/cl" className="w-full max-w-md justify-center">
        <Button data-part="focusmain/cl/btn" variant="outline" size="lg" disabled={!canGoBack} onClick={onBack}>
          {t('study.review.prevPage')}
        </Button>
        <Button data-part="focusmain/cl/btn-2" size="lg" onClick={onNext}>
          {t('study.review.next')}
          <ChevronRightIcon data-icon="inline-end" aria-hidden="true" />
        </Button>
      </ActionGroup>
      <KeyHints
        hints={[
          { cap: '←', label: t('study.keys.previous') },
          { cap: '→', label: t('study.keys.next') },
          ...(onSpeak === undefined ? [] : [{ cap: 'R', label: t('study.keys.listen') }]),
        ]}
      />
      {note === undefined ? null : <p data-part="focusmain/meta-2" className="hidden text-muted-foreground type-meta md:block">{note}</p>}
    </>
  )
}
