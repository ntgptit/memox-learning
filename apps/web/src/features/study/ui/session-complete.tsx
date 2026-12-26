import { CheckIcon } from 'lucide-react'
import { useId } from 'react'

import { Button, buttonVariants } from '@/components/ui/button'
import type { StreakWeekDay } from '@/features/stats'
import { useT } from '@/shared/hooks/use-t'
import type { FlashcardFace } from '@/shared/lib/card-typography'
import { ActionGroup, AppLink, SectionSurface, StreakIcon } from '@/shared/ui'

import type { BoxMove } from '../domain/box-moves'
import { BoxLadder } from './box-ladder'
import type { SessionStateLink } from './session-states'
import { StudyWeek } from './study-week'
import { useBoxName } from './use-box-name'

export interface CompleteAction {
  label: string
  onClick?: () => void
  link?: SessionStateLink
  disabled?: boolean
}

export interface AttentionCard {
  id: string
  front: FlashcardFace
  back: FlashcardFace
  mark?: string | undefined
}

export interface CompleteMood {
  streakDays: number | null
  minutes: number
  week?: readonly StreakWeekDay[] | null
}

export interface SessionCompleteProps {
  title: string
  body?: string | undefined
  mood?: CompleteMood | undefined
  clean?: boolean | undefined
  moves?: readonly BoxMove[] | undefined
  attention?: readonly AttentionCard[] | undefined
  primary: CompleteAction
  secondary?: CompleteAction | undefined
}

const ATTENTION_SHOWN = 5

function ActionButton({ action, primary }: { action: CompleteAction; primary: boolean }) {
  const variant = primary ? 'default' : 'outline'
  const size = primary ? 'lg' : 'default'
  if (action.link !== undefined) {
    return (
      <AppLink to={action.link.to} params={action.link.params} search={action.link.search} className={buttonVariants({ variant, size })}>
        {action.label}
      </AppLink>
    )
  }
  return (
    <Button variant={variant} size={size} onClick={action.onClick} disabled={action.disabled}>
      {action.label}
    </Button>
  )
}

function Mood({ streakDays, minutes }: Pick<CompleteMood, 'streakDays' | 'minutes'>) {
  const t = useT()
  const streak = streakDays !== null && streakDays > 0 ? t('study.complete.streak', { days: streakDays }) : null
  return (
    <p data-part="focusmain/mood" className="flex items-center justify-center gap-2 text-muted-foreground type-lead">
      {streak === null ? null : <StreakIcon />}
      <span>{streak === null ? t('study.complete.minutes', { minutes }) : t('study.complete.mood', { streak, time: t('study.complete.minutes', { minutes }) })}</span>
    </p>
  )
}

function Attention({ cards, moves }: { cards: readonly AttentionCard[]; moves: readonly BoxMove[] }) {
  const t = useT()
  const headingId = useId()
  const boxName = useBoxName()
  const shown = cards.slice(0, ATTENTION_SHOWN)
  const markOf = (card: AttentionCard) => {
    if (card.mark !== undefined) return card.mark
    const move = moves.find((item) => item.id === card.id)
    if (move === undefined) return null
    return move.from === move.to ? boxName(move.to) : t('study.complete.moved', { from: boxName(move.from), to: boxName(move.to) })
  }
  return (
    <SectionSurface as="section" aria-labelledby={headingId} data-part="focusmain/attention" className="flex w-full flex-col gap-3 text-left">
      <div className="flex items-baseline justify-between gap-3">
        <h3 id={headingId} className="text-foreground type-label">
          {t('study.complete.attention')}
        </h3>
        <span className="text-muted-foreground type-meta tabular-nums">{t('study.complete.attentionCount', { count: cards.length })}</span>
      </div>
      <ul data-part="focusmain/rows" className="divide-y divide-border">
        {shown.map((card) => (
          <li key={card.id} className="flex min-h-16 items-center justify-between gap-4 py-3 first:pt-1 last:pb-1">
            <span className="flex min-w-0 flex-col">
              <span lang={card.front.lang} dir={card.front.dir} className="truncate break-keep text-foreground type-item">
                {card.front.text}
              </span>
              <span lang={card.back.lang} dir={card.back.dir} className="truncate text-muted-foreground type-meta">
                {card.back.text}
              </span>
            </span>
            <span className="shrink-0 text-destructive type-meta tabular-nums">{markOf(card)}</span>
          </li>
        ))}
      </ul>
      {cards.length > shown.length ? <p className="text-muted-foreground type-meta">{t('study.complete.attentionMore', { count: cards.length - shown.length })}</p> : null}
    </SectionSurface>
  )
}

export function SessionComplete({ title, body, mood, clean = false, moves = [], attention = [], primary, secondary }: SessionCompleteProps) {
  const t = useT()
  const ladder = moves.length > 0
  const week = mood?.week ?? null
  return (
    <div className="flex w-full max-w-155 flex-col gap-6">
      <SectionSurface as="section" surface="tray" density="flush" aria-labelledby="session-complete-title" className="flex w-full flex-col items-center gap-7 p-6 text-center md:gap-8 md:p-8">
        <div className="flex w-full flex-col items-center gap-2">
          <h2 id="session-complete-title" data-part="focusmain/h1" className="text-foreground type-title">
            {title}
          </h2>
          {mood === undefined ? null : <Mood streakDays={mood.streakDays} minutes={mood.minutes} />}
          {clean ? (
            <p data-part="focusmain/clean" className="flex items-center justify-center gap-2 text-success type-lead">
              <CheckIcon aria-hidden="true" className="size-5 shrink-0" />
              <span>{t('study.complete.clean')}</span>
            </p>
          ) : null}
          {week === null ? null : <StudyWeek week={week} part="focusmain/week" justStudied />}
          {body === undefined || ladder ? null : <p data-part="focusmain/lead" className="text-muted-foreground type-lead">{body}</p>}
        </div>
        {ladder ? <BoxLadder moves={moves} caption={body} /> : null}
        <ActionGroup data-part="focusmain/cl" className="justify-center">
          <ActionButton action={primary} primary />
          {secondary === undefined ? null : <ActionButton action={secondary} primary={false} />}
        </ActionGroup>
      </SectionSurface>
      {attention.length === 0 ? null : <Attention cards={attention} moves={moves} />}
    </div>
  )
}
