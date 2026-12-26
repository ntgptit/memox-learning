import { useMemo, useRef, useState } from 'react'

import { Toggle } from '@/components/ui/toggle'
import { useCardFontStyle } from '@/shared/hooks/use-card-font'
import { useT } from '@/shared/hooks/use-t'
import { ANSWER_ANIMATION_CLASS, answerHaptic } from '@/shared/lib/answer-feedback'
import { haptic } from '@/shared/lib/haptics'
import { shuffled } from '@/shared/lib/shuffle'
import { cn } from '@/shared/lib/utils'

import type { SessionCard } from '../domain/session-card'

export const MATCH_LOCK_MS = 700
const MATCH_FADE_MS = 150

export interface MatchGameProps {
  block: readonly SessionCard[]
  matched: ReadonlySet<string>
  progress: (pairedInBlock: number) => string
  onPair: (cardId: string, correct: boolean) => void
  onRight: (card: SessionCard, done: () => void) => void
  onBusyChange: (busy: boolean) => void
  random?: () => number
}

type Side = 'word' | 'meaning'
type Flash = { word: string; meaning: string; correct: boolean } | null

export function MatchGame({ block, matched, progress, onPair, onRight, onBusyChange, random }: MatchGameProps) {
  const t = useT()
  const [words] = useState(() => shuffled(block, random))
  const [meanings] = useState(() => shuffled(block, random))
  const [paired, setPaired] = useState<ReadonlySet<string>>(() => new Set(block.filter((card) => matched.has(card.cardId)).map((card) => card.cardId)))
  const [fading, setFading] = useState<ReadonlySet<string>>(new Set())
  const [chosen, setChosen] = useState<{ word: string | null; meaning: string | null }>({ word: null, meaning: null })
  const [flash, setFlash] = useState<Flash>(null)
  const locked = useRef(false)
  const wordStyle = useCardFontStyle(block[0]?.front.lang ?? 'und')
  const meaningStyle = useCardFontStyle(block[0]?.back.lang ?? 'und')

  const grade = (word: string, meaning: string) => {
    locked.current = true
    const correct = word === meaning
    answerHaptic(correct ? 'correct' : 'wrong')
    setFlash({ word, meaning, correct })
    if (!correct) {
      onPair(word, false)
      window.setTimeout(() => {
        setFlash(null)
        setChosen({ word: null, meaning: null })
        locked.current = false
      }, MATCH_LOCK_MS)
      return
    }
    const card = block.find((item) => item.cardId === word)
    onBusyChange(true)
    onPair(word, true)
    const finish = () => {
      setFading((current) => new Set(current).add(word))
      window.setTimeout(() => {
        setPaired((current) => new Set(current).add(word))
        setFlash(null)
        setChosen({ word: null, meaning: null })
        locked.current = false
        onBusyChange(false)
      }, MATCH_FADE_MS)
    }
    if (card === undefined) finish()
    else onRight(card, finish)
  }

  const choose = (side: Side, cardId: string) => {
    if (locked.current || paired.has(cardId)) return
    const next = { ...chosen, [side]: chosen[side] === cardId ? null : cardId }
    setChosen(next)
    if (next.word !== null && next.meaning !== null) return grade(next.word, next.meaning)
    haptic('tick')
  }

  const rows = useMemo(() => Array.from({ length: Math.max(words.length, meanings.length) }, (_, index) => index), [words.length, meanings.length])

  const tile = (side: Side, card: SessionCard | undefined) => {
    if (card === undefined) return <div aria-hidden="true" />
    const face = side === 'word' ? card.front : card.back
    const id = card.cardId
    const textStyle = side === 'word' ? wordStyle : meaningStyle
    const textClassName = cn('line-clamp-2 min-w-0 break-keep', side === 'word' ? 'text-scaled-lg' : 'text-scaled-base')
    if (paired.has(id)) {
      return (
        <div aria-hidden="true" className="flex h-full min-h-14 min-w-0 items-center justify-center rounded-2xl border border-dashed border-field-edge/40 bg-surface-raised/45 px-4 py-3 text-center md:min-h-16 text-muted-foreground">
          <span lang={face.lang} dir={face.dir} style={textStyle} className={textClassName}>
            {face.text}
          </span>
        </div>
      )
    }
    const inFlash = flash !== null && flash[side] === id
    const pressed = chosen[side] === id
    return (
      <div
        className={cn(
          'flex h-full min-w-0 rounded-2xl motion-safe:transition-opacity',
          !inFlash && !pressed && 'shadow-card-rest hover:shadow-card-hover motion-card-lift',
          fading.has(id) && 'opacity-0',
        )}
      >
        <Toggle
          variant="tile"
          size="tile"
          pressed={pressed}
          onPressedChange={() => choose(side, id)}
          data-feedback={inFlash ? (flash.correct ? 'correct' : 'wrong') : undefined}
          className={cn('h-full w-full min-w-0', inFlash && ANSWER_ANIMATION_CLASS[flash.correct ? 'correct' : 'wrong'])}
          title={face.text}
        >
          <span lang={face.lang} dir={face.dir} style={textStyle} className={textClassName}>
            {face.text}
          </span>
        </Toggle>
      </div>
    )
  }

  return (
    <>
      <div className="flex flex-col items-center gap-1 text-center">
        <h2 data-part="focusmain/h1" className="type-heading">{t('study.match.title')}</h2>
        <p data-part="focusmain/meta" className="text-muted-foreground type-meta">{progress(paired.size)}</p>
      </div>
      <div data-part="focusmain/match" className="grid w-full max-w-155 auto-rows-fr grid-cols-2 items-stretch gap-3" role="group" aria-label={t('study.match.board')}>
        {rows.map((index) => (
          <div key={index} className="contents">
            {tile('word', words[index])}
            {tile('meaning', meanings[index])}
          </div>
        ))}
      </div>
      <p role="status" className="sr-only type-meta">
        {flash === null ? '' : flash.correct ? t('study.match.right') : t('study.match.wrong')}
      </p>
    </>
  )
}
