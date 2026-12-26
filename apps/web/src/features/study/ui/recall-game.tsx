import { ChevronRightIcon, TimerIcon } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { usePageVisible } from '@/shared/hooks/use-page-visible'
import { useT } from '@/shared/hooks/use-t'
import { SrsMaturityBadge, type SrsMaturityIndex } from '@/shared/ui'

import type { SessionCard } from '../domain/session-card'
import { FlipCard, type SwipeGrade } from './flip-card'
import { GameCard, GameCardMeaning, GameCardWord } from './game-card'
import { KeyHints } from './key-hints'
import { isListenKey, useSessionKeys } from './use-session-keys'

export interface RecallGameProps {
  card: SessionCard
  deckName: string | null
  position: string
  timerSeconds: number
  onAnswer: (remembered: boolean) => void
  onRevealed?: (() => void) | undefined
  onSpeak?: (() => void) | undefined
  onEdit?: (() => void) | undefined
  paused?: boolean
  onForget?: (() => void) | undefined
  gradeHints?: { forgot: string; remembered: string } | undefined
  maturity?: { index: SrsMaturityIndex; label: string } | undefined
}

type Shown = 'hidden' | 'revealed' | 'timeUp'

const FORGOT_KEYS = new Set(['1', 'ArrowLeft'])
const REMEMBERED_KEYS = new Set(['2', 'ArrowRight'])
const NEXT_KEYS = new Set(['ArrowRight', 'Enter', ' ', '1'])

export function RecallGame({ card, deckName, position, timerSeconds, onAnswer, onRevealed, onSpeak, onEdit, paused = false, onForget, gradeHints, maturity }: RecallGameProps) {
  const t = useT()
  const [shown, setShown] = useState<Shown>('hidden')
  const [leftMs, setLeftMs] = useState(() => Math.max(1, timerSeconds) * 1000)
  const [deadline, setDeadline] = useState<number | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [lean, setLean] = useState<SwipeGrade | null>(null)
  const answered = useRef(false)
  const revealedRef = useRef(onRevealed)
  useEffect(() => {
    revealedRef.current = onRevealed
  }, [onRevealed])

  const shownRef = useRef<Shown>('hidden')
  const reveal = useCallback((how: Exclude<Shown, 'hidden'>) => {
    if (shownRef.current !== 'hidden') return
    shownRef.current = how
    setShown(how)
    revealedRef.current?.()
  }, [])

  const previousTimer = useRef(timerSeconds)

  const visible = usePageVisible()
  const running = shown === 'hidden' && !paused && visible
  useEffect(() => {
    if (!running) {
      if (shownRef.current === 'hidden' && previousTimer.current !== timerSeconds) {
        previousTimer.current = timerSeconds
        setLeftMs(Math.max(1, timerSeconds) * 1000)
      }
      return
    }
    const remaining = previousTimer.current === timerSeconds ? leftMs : Math.max(1, timerSeconds) * 1000
    previousTimer.current = timerSeconds
    const startedAt = Date.now()
    const until = startedAt + remaining
    setNow(startedAt)
    setDeadline(until)
    const tick = window.setInterval(() => setNow(Date.now()), 250)
    const end = window.setTimeout(() => reveal('timeUp'), remaining)
    return () => {
      window.clearInterval(tick)
      window.clearTimeout(end)
      setLeftMs(Math.max(0, until - Date.now()))
      setDeadline(null)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, reveal, timerSeconds])
  const left = Math.max(0, Math.ceil((deadline === null ? leftMs : deadline - now) / 1000))

  const answer = (remembered: boolean) => {
    if (answered.current) return
    answered.current = true
    onAnswer(remembered)
  }
  const speak = shown === 'hidden' ? undefined : onSpeak

  useSessionKeys((event) => {
    if (paused) return false
    if (shown === 'hidden' && (event.key === ' ' || event.key === 'Enter')) reveal('revealed')
    else if (shown === 'revealed' && FORGOT_KEYS.has(event.key)) answer(false)
    else if (shown === 'revealed' && REMEMBERED_KEYS.has(event.key)) answer(true)
    else if (shown === 'timeUp' && NEXT_KEYS.has(event.key)) answer(false)
    else if (speak !== undefined && isListenKey(event)) speak()
    else return false
    return true
  })

  return (
    <>
      <div data-part="focusmain/cl" className="flex min-h-7 w-full max-w-155 items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <p data-part="focusmain/cl/meta" className="text-muted-foreground type-label">{position}</p>
          {maturity === undefined ? null : <SrsMaturityBadge index={maturity.index} label={maturity.label} size="sm" />}
        </div>
        {shown === 'hidden' ? (
          <span className="inline-flex shrink-0 rounded-full bg-surface-raised shadow-xs">
            <Badge data-part="focusmain/cl/chip" variant="outline" aria-live="off" className="tabular-nums">
              <TimerIcon aria-hidden="true" />
              {t('study.recall.timeLeft', { seconds: left })}
            </Badge>
          </span>
        ) : null}
      </div>
      <FlipCard
        flipped={shown !== 'hidden'}
        onFlip={shown === 'hidden' ? () => reveal('revealed') : undefined}
        onSwipe={shown === 'revealed' ? (grade) => answer(grade === 'remembered') : undefined}
        onLean={setLean}
        front={
          <GameCard deckName={deckName} onEdit={onEdit} stacked={false}>
            <GameCardMeaning face={card.back} divided={false} />
            <p className="mt-5 mb-auto flex min-h-24 shrink-0 items-center justify-center rounded-2xl border border-dashed border-object-line px-4 py-3 text-center text-object-muted-foreground type-label md:mt-6">
              {t('study.recall.hiddenShort')}
            </p>
          </GameCard>
        }
        back={
          shown === 'hidden' ? null : (
            <GameCard deckName={deckName} onSpeak={speak} onEdit={onEdit} stacked={false}>
              <GameCardWord face={card.front} live />
              <GameCardMeaning face={card.back} />
            </GameCard>
          )
        }
      />
      {shown === 'hidden' ? (
        <Button size="lg" onClick={() => reveal('revealed')}>
          {t('study.recall.reveal')}
        </Button>
      ) : shown === 'timeUp' ? (
        <Button size="lg" onClick={() => answer(false)}>
          {t('study.recall.next')}
          <ChevronRightIcon data-icon="inline-end" aria-hidden="true" />
        </Button>
      ) : (
        <div data-part="focusmain/grade" className="flex w-full max-w-155 flex-col items-center gap-3">
          <div className="grid w-full grid-cols-2 items-stretch gap-3">
            <Button data-part="focusmain/grade/a" variant="forgot" size="tile" data-preview={lean === 'forgot' ? 'hover' : undefined} onClick={() => answer(false)} className="h-full min-w-0">
              <span className="flex min-w-0 flex-col items-center gap-0.5 text-center">
                <span>{t('study.recall.forgot')}</span>
                {gradeHints === undefined ? null : <span className="type-meta">{gradeHints.forgot}</span>}
              </span>
            </Button>
            <Button data-part="focusmain/grade/a-2" variant="remembered" size="tile" data-preview={lean === 'remembered' ? 'hover' : undefined} onClick={() => answer(true)} className="h-full min-w-0">
              <span className="flex min-w-0 flex-col items-center gap-0.5 text-center">
                <span>{t('study.recall.remembered')}</span>
                {gradeHints === undefined ? null : <span className="type-meta">{gradeHints.remembered}</span>}
              </span>
            </Button>
          </div>
          <p className="text-center text-muted-foreground type-meta md:hidden motion-reduce:hidden">{t('study.recall.swipeHint')}</p>
        </div>
      )}
      <div className="flex flex-col items-center gap-1.5">
        <KeyHints
          hints={[
            ...(shown === 'hidden' ? [{ cap: 'Space', label: t('study.keys.flip') }] : []),
            ...(shown === 'timeUp' ? [{ cap: 'Space', label: t('study.recall.next') }] : []),
            ...(shown === 'revealed'
              ? [
                  { cap: '1', label: t('study.keys.forgot') },
                  { cap: '2', label: t('study.keys.remembered') },
                ]
              : []),
            ...(speak === undefined ? [] : [{ cap: 'R', label: t('study.keys.listen') }]),
          ]}
        />
        {shown === 'hidden' || onForget === undefined ? null : (
          <Button variant="ghost" size="sm" onClick={onForget}>
            {t('study.forget.button')}
          </Button>
        )}
      </div>
    </>
  )
}
