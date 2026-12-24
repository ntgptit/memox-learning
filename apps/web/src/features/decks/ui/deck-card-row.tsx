import { EyeIcon, EyeOffIcon, Volume2Icon } from 'lucide-react'
import { useId } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { summarizeSrsBox, type SrsBoxPosition } from '@/features/srs'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { AppLink } from '@/shared/ui'

import type { DeckCardRowModel, DeckCardStatus } from '../screens/deck-card-rows'

const BOX_BAR_HEIGHTS = ['h-1.5', 'h-2.5', 'h-3', 'h-3.5', 'h-4.5', 'h-5', 'h-6'] as const

function CardBox({ position }: { position: SrsBoxPosition }) {
  const t = useT()
  const { stage, filledBoxes: filled, totalBoxes: total } = summarizeSrsBox(position)
  const learned = stage === 'learned'
  const label = t('card.list.boxLevel', { stage, box: filled, total })
  const fillClass = learned ? 'bg-success' : 'bg-rail-fill'
  const captionClass = learned ? 'text-success' : filled > 0 ? 'text-foreground' : 'text-muted-foreground'
  return (
    <Tooltip>
      <TooltipTrigger render={<span className="flex w-11 shrink-0 flex-col items-center justify-center gap-1" />}>
        <span role="img" aria-label={label} className="inline-flex h-6 items-end gap-0.5">
          {BOX_BAR_HEIGHTS.map((height, index) => (
            <span
              key={index}
              data-filled={index < filled ? '' : undefined}
              className={cn(
                'w-1 rounded-full motion-safe:transition-colors motion-safe:duration-150',
                height,
                index < filled ? fillClass : 'bg-rail',
              )}
            />
          ))}
        </span>
        <span aria-hidden="true" className={cn('type-meta whitespace-nowrap tabular-nums', captionClass)}>
          {`${filled}/${total}`}
        </span>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

function StatusChip({ status, id }: { status: DeckCardStatus; id: string }) {
  const t = useT()
  const label =
    status.kind === 'due'
      ? t('card.list.due')
      : status.kind === 'new'
        ? t('card.list.filterNew')
        : status.kind === 'learned'
          ? t('card.list.filterLearned')
          : status.kind === 'excluded'
            ? t('card.list.excludedShort')
            : t('card.list.box', { box: status.box })
  const variant = status.kind === 'due' ? 'accent' : status.kind === 'learned' ? 'success' : 'secondary'
  return (
    <Badge id={id} variant={variant} className="shrink-0">
      {label}
    </Badge>
  )
}

export interface DeckCardRowProps {
  deckId: string
  card: DeckCardRowModel
  termLang: string
  onSpeak?: () => void
  onToggleExcluded?: () => void
  highlighted?: boolean
  part?: string
  select?: { checked: boolean; onToggle: () => void }
}

export function DeckCardRow({ deckId, card, termLang, onSpeak, onToggleExcluded, highlighted = false, part, select }: DeckCardRowProps) {
  const t = useT()
  const chipId = useId()
  const excluded = card.status?.kind === 'excluded'
  const transcription = card.transcription?.trim() ?? ''
  const note = card.note?.trim() ?? ''
  const body = (
    <>
      <CardBox position={card.box} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span lang={termLang} className="truncate break-keep type-item text-foreground">
            {card.word}
          </span>
          {transcription === '' ? null : (
            <span lang={termLang} className="truncate break-keep type-meta text-muted-foreground">
              {transcription}
            </span>
          )}
        </span>
        <span className="text-balance break-words type-meta text-muted-foreground">{card.meaning}</span>
        {note === '' ? null : <span className="truncate type-meta text-muted-foreground">{note}</span>}
      </span>
    </>
  )
  return (
    <li data-part={part} id={`card-${card.id}`} data-highlighted={highlighted || undefined} data-excluded={excluded || undefined} className="min-w-0">
      <div
        data-highlighted={highlighted || undefined}
        className="flex min-w-0 items-center gap-3 px-4 py-3 motion-safe:transition motion-safe:duration-150 motion-safe:ease-out hover:bg-secondary/60 data-highlighted:bg-accent/50 md:gap-4 md:px-6"
      >
        {select === undefined ? (
          <AppLink
            to="/decks/$deckId/cards/$cardId"
            params={{ deckId, cardId: card.id }}
            aria-describedby={card.status === null ? undefined : chipId}
            className={cn('flex min-w-0 flex-1 items-center gap-3 rounded-2xl md:gap-4', excluded && 'opacity-60')}
          >
            {body}
          </AppLink>
        ) : (
          <label className={cn('flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-2xl md:gap-4', excluded && 'opacity-60')}>
            <Checkbox checked={select.checked} onCheckedChange={select.onToggle} aria-label={card.word} aria-describedby={card.status === null ? undefined : chipId} />
            {body}
          </label>
        )}
        {card.status === null ? null : <StatusChip status={card.status} id={chipId} />}
        {onToggleExcluded === undefined || select !== undefined ? null : (
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="quiet"
                  size="icon-sm"
                  aria-pressed={excluded}
                  aria-label={t(excluded ? 'card.list.show' : 'card.list.hide', { text: card.word })}
                  onClick={onToggleExcluded}
                />
              }
            >
              {excluded ? <EyeIcon /> : <EyeOffIcon />}
            </TooltipTrigger>
            <TooltipContent>{t(excluded ? 'card.list.showTooltip' : 'card.list.hideTooltip')}</TooltipContent>
          </Tooltip>
        )}
        {onSpeak === undefined || select !== undefined ? null : (
          <Tooltip>
            <TooltipTrigger
              render={<Button variant="quiet" size="icon-sm" aria-label={t('card.list.speak', { text: card.word })} onClick={onSpeak} className="max-md:hidden" />}
            >
              <Volume2Icon />
            </TooltipTrigger>
            <TooltipContent>{t('flashcard.speak')}</TooltipContent>
          </Tooltip>
        )}
      </div>
    </li>
  )
}
