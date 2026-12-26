import { CheckIcon, XIcon } from 'lucide-react'
import { useRef, useState } from 'react'

import { Button } from '@/components/ui/button'
import { useCardFontStyle } from '@/shared/hooks/use-card-font'
import { useT } from '@/shared/hooks/use-t'
import { ANSWER_ANIMATION_CLASS, answerHaptic } from '@/shared/lib/answer-feedback'
import { cn } from '@/shared/lib/utils'
import { SrsMaturityBadge, type SrsMaturityIndex } from '@/shared/ui'

import type { GuessOption } from '../domain/guess-options'
import type { SessionCard } from '../domain/session-card'
import { GameCard, GameCardWord } from './game-card'
import { KeyHints } from './key-hints'
import { isListenKey, useSessionKeys } from './use-session-keys'

export const GUESS_LOCK_MS = 700

export interface GuessGameProps {
  card: SessionCard
  deckName: string | null
  position: string
  options: readonly GuessOption[]
  onPick: (correct: boolean, hadWrong: boolean) => void
  onRight: (done: () => void) => void
  onBusyChange: (busy: boolean) => void
  onSpeak?: (() => void) | undefined
  onEdit?: (() => void) | undefined
  onForget?: (() => void) | undefined
  maturity?: { index: SrsMaturityIndex; label: string } | undefined
}

type Feedback = { cardId: string; correct: boolean } | null

export function GuessGame({ card, deckName, position, options, onPick, onRight, onBusyChange, onSpeak, onEdit, onForget, maturity }: GuessGameProps) {
  const t = useT()
  const [feedback, setFeedback] = useState<Feedback>(null)
  const locked = useRef(false)
  const hadWrong = useRef(false)
  const answerStyle = useCardFontStyle(card.back.lang)

  const pick = (option: GuessOption) => {
    if (locked.current) return
    locked.current = true
    const correct = option.cardId === card.cardId
    answerHaptic(correct ? 'correct' : 'wrong')
    setFeedback({ cardId: option.cardId, correct })
    if (correct) {
      onBusyChange(true)
      onPick(true, hadWrong.current)
      onRight(() => onBusyChange(false))
      return
    }
    onPick(false, hadWrong.current)
    hadWrong.current = true
    window.setTimeout(() => {
      locked.current = false
      setFeedback(null)
    }, GUESS_LOCK_MS)
  }

  useSessionKeys((event) => {
    if (onSpeak !== undefined && isListenKey(event)) {
      onSpeak()
      return true
    }
    const option = options[Number.parseInt(event.key, 10) - 1]
    if (option === undefined) return false
    pick(option)
    return true
  })

  return (
    <>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <p data-part="focusmain/meta" className="text-muted-foreground type-label">{position}</p>
        {maturity === undefined ? null : <SrsMaturityBadge index={maturity.index} label={maturity.label} size="sm" />}
      </div>
      <GameCard size="game" deckName={deckName} onSpeak={onSpeak} onEdit={onEdit}>
        <GameCardWord face={card.front} />
      </GameCard>
      <ul data-part="focusmain/answers" aria-label={t('study.guess.options')} className="grid w-full max-w-155 grid-cols-1 items-stretch gap-2 md:grid-cols-2 md:gap-3">
        {options.map((option, index) => {
          const state = feedback?.cardId === option.cardId ? (feedback.correct ? 'correct' : 'wrong') : undefined
          return (
            <li key={option.cardId} className={cn('flex min-w-0 rounded-2xl md:last:odd:col-span-2', state === undefined && 'shadow-card-rest hover:shadow-card-hover motion-card-lift')}>
              <Button variant="choice" size="tile" data-feedback={state} title={option.text} onClick={() => pick(option)} className={cn('h-full min-h-12 w-full min-w-0 py-2 tall:min-h-14 tall:py-3 md:min-h-14 md:py-3', state !== undefined && ANSWER_ANIMATION_CLASS[state])}>
                <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-chip text-muted-foreground type-label">
                  {index + 1}
                </span>
                <span lang={card.back.lang} dir={card.back.dir} style={answerStyle} className="line-clamp-2 min-w-0 flex-1 break-keep text-scaled-base">
                  {option.text}
                </span>
                {state === 'correct' ? <CheckIcon aria-hidden="true" /> : state === 'wrong' ? <XIcon aria-hidden="true" /> : null}
              </Button>
            </li>
          )
        })}
      </ul>
      <div className="flex flex-col items-center gap-1.5">
        <KeyHints
          hints={[
            { cap: options.length > 1 ? `1–${options.length}` : '1', label: t('study.keys.pick') },
            ...(onSpeak === undefined ? [] : [{ cap: 'R', label: t('study.keys.listen') }]),
          ]}
        />
        <div className="grid min-h-9 place-items-center *:col-start-1 *:row-start-1">
          {onForget === undefined ? null : (
            <Button variant="ghost" size="sm" onClick={onForget} className={cn(feedback !== null && 'invisible')}>
              {t('study.forget.button')}
            </Button>
          )}
          <p role="status" className="type-label">
            {feedback === null ? null : feedback.correct ? (
              <span className="text-success">{t('study.guess.correct')}</span>
            ) : (
              <span className="text-destructive">{t('study.guess.tryAgain')}</span>
            )}
          </p>
        </div>
      </div>
    </>
  )
}
