import { CheckIcon, ListFilterIcon, SearchIcon, Volume2Icon, XIcon } from 'lucide-react'
import { useId, useState, type Ref } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group'
import { DECK_CARD_FILTERS, DECK_CARD_SORTS, type DeckCardFilter, type DeckCardSort } from '@/features/catalogue'
import type { MessageId } from '@/l10n/messages'
import { useT } from '@/shared/hooks/use-t'
import { MASTERY_LEVEL_STEPS, masteryLevel } from '@/shared/lib/mastery-level'
import { cn } from '@/shared/lib/utils'
import { ActionGroup, AppLink, SectionSurface, sectionSurfaceClassName } from '@/shared/ui'

import type { DeckCardRowModel, DeckCardStatus } from '../screens/deck-card-rows'

import { CardSelectionBar, type CardListSelection } from './card-selection-bar'

export type { CardListSelection } from './card-selection-bar'

const FILTER_LABEL: Record<DeckCardFilter, MessageId> = { due: 'card.list.filterDue', new: 'card.list.filterNew', learned: 'card.list.filterLearned' }
const SORT_LABEL: Record<DeckCardSort, MessageId> = { original: 'card.list.sortOriginal', newest: 'card.list.sortNewest', alphabetical: 'card.list.sortAlphabetical', study: 'card.list.sortStudy' }
const NO_FILTER = { value: 'all', label: 'card.list.filterAll' } as const
const FILTERS: readonly { value: DeckCardFilter | 'all'; label: MessageId }[] = [NO_FILTER, ...DECK_CARD_FILTERS.map((value) => ({ value, label: FILTER_LABEL[value] }))]
const SORTS = DECK_CARD_SORTS.map((value) => ({ value, label: SORT_LABEL[value] }))

function CardMastery({ steps, label, caption }: { steps: number; label: string; caption: string }) {
  const filled = Math.min(MASTERY_LEVEL_STEPS, Math.max(0, Math.floor(steps)))
  return (
    <span className="flex min-h-11 min-w-13 shrink-0 flex-col items-center justify-center gap-1 rounded-xl border border-border bg-secondary px-2 py-1.5">
      <span role="img" aria-label={label} className="inline-flex h-1.5 w-9 shrink-0 gap-0.5">
        {Array.from({ length: MASTERY_LEVEL_STEPS }, (_, index) => (
          <span
            key={index}
            data-filled={index < filled ? '' : undefined}
            className={cn('h-full flex-1 rounded-xs', index < filled ? 'bg-rail-fill' : 'border border-subtle-foreground bg-rail')}
          />
        ))}
      </span>
      <span aria-hidden="true" className="type-meta whitespace-nowrap text-muted-foreground tabular-nums">
        {caption}
      </span>
    </span>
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
  highlighted?: boolean
  part?: string
  select?: { checked: boolean; onToggle: () => void }
}

export function DeckCardRow({ deckId, card, termLang, onSpeak, highlighted = false, part, select }: DeckCardRowProps) {
  const t = useT()
  const chipId = useId()
  const { steps } = masteryLevel(card.masteryPercent)
  const transcription = card.transcription?.trim() ?? ''
  const note = card.note?.trim() ?? ''
  const body = (
    <>
      <CardMastery steps={steps} label={t('card.list.mastery', { steps })} caption={t('stats.mastery.row', { steps })} />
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
    <li data-part={part} id={`card-${card.id}`} data-highlighted={highlighted || undefined} className="min-w-0">
      <div
        data-highlighted={highlighted || undefined}
        className="flex min-w-0 items-center gap-3 px-4 py-3 motion-safe:transition motion-safe:duration-150 motion-safe:ease-out hover:bg-secondary/60 data-highlighted:bg-accent/50 md:gap-4 md:px-6"
      >
        {select === undefined ? (
          <AppLink
            to="/decks/$deckId/cards/$cardId"
            params={{ deckId, cardId: card.id }}
            aria-describedby={card.status === null ? undefined : chipId}
            className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl md:gap-4"
          >
            {body}
          </AppLink>
        ) : (
          <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-2xl md:gap-4">
            <Checkbox checked={select.checked} onCheckedChange={select.onToggle} aria-label={card.word} aria-describedby={card.status === null ? undefined : chipId} />
            {body}
          </label>
        )}
        {card.status === null ? null : <StatusChip status={card.status} id={chipId} />}
        {onSpeak === undefined || select !== undefined ? null : (
          <Button variant="quiet" size="icon-sm" aria-label={t('card.list.speak', { text: card.word })} onClick={onSpeak} className="max-md:hidden">
            <Volume2Icon />
          </Button>
        )}
      </div>
    </li>
  )
}

export interface DeckCardListProps {
  deckId: string
  termLang: string
  totalCards: number
  cards: readonly DeckCardRowModel[]
  query: string
  onQueryChange: (query: string) => void
  filter: DeckCardFilter | null
  onFilterChange: (filter: DeckCardFilter | null) => void
  sort: DeckCardSort
  onSortChange: (sort: DeckCardSort) => void
  narrowed: boolean
  onSpeak?: (card: DeckCardRowModel) => void
  justAdded: string | null
  endOfList: Ref<HTMLDivElement>
  selection?: CardListSelection
}

export function DeckCardList(props: DeckCardListProps) {
  const t = useT()
  const { deckId, termLang, totalCards, cards, query, onQueryChange, filter, onFilterChange, sort, onSortChange, narrowed, onSpeak, justAdded, endOfList, selection } = props
  const selecting = selection?.active === true
  const [searching, setSearching] = useState(query !== '')
  const searchId = useId()
  return (
    <div className="@container relative mx-auto flex w-full max-w-312 min-w-0 flex-col gap-8 px-4 pt-8 md:gap-10 md:px-6 md:pt-10">
      <section data-part="sec" aria-labelledby="deck-cards-title" className="flex flex-col gap-4">
        <div data-part="sec/sh" className="flex flex-wrap items-center gap-2">
          <h2 data-part="sec/sh/h2" id="deck-cards-title" className="shrink-0 type-heading text-foreground">
            {narrowed ? t('card.list.matches', { count: cards.length }) : t('card.list.count', { count: totalCards })}
          </h2>
          <ActionGroup className="min-w-0 flex-1 justify-end gap-2">
            {searching ? null : (
              <Button variant="outline" size="sm" onClick={() => setSearching(true)}>
                <SearchIcon data-icon="inline-start" aria-hidden="true" />
                {t('card.list.searchShort')}
              </Button>
            )}
            {selection === undefined || selection.active ? null : (
              <Button variant="outline" size="sm" onClick={() => selection.onStart()}>
                <CheckIcon data-icon="inline-start" aria-hidden="true" />
                {t('card.bulk.start')}
              </Button>
            )}
          </ActionGroup>
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" size="icon-sm" aria-label={t('card.list.viewMenu')} />}>
              <ListFilterIcon />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuGroup>
                <DropdownMenuLabel>{t('card.list.filterLabel')}</DropdownMenuLabel>
                <DropdownMenuRadioGroup value={filter ?? 'all'} onValueChange={(value: string) => onFilterChange(value === 'all' ? null : (value as DeckCardFilter))}>
                  {FILTERS.map((item) => (
                    <DropdownMenuRadioItem key={item.value} value={item.value}>
                      {t(item.label)}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuLabel>{t('card.list.sortLabel')}</DropdownMenuLabel>
                <DropdownMenuRadioGroup value={sort} onValueChange={(value: string) => onSortChange(value as DeckCardSort)}>
                  {SORTS.map((item) => (
                    <DropdownMenuRadioItem key={item.value} value={item.value}>
                      {t(item.label)}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        {searching ? (
          <SectionSurface density="compact" radius="lg">
            <InputGroup>
              <InputGroupAddon>
                <SearchIcon aria-hidden="true" />
              </InputGroupAddon>
              <InputGroupInput id={searchId} type="search" autoFocus aria-label={t('card.list.search')} placeholder={t('search.placeholder')} value={query} onChange={(event) => onQueryChange(event.target.value)} />
              <InputGroupAddon align="inline-end">
                <InputGroupButton
                  size="icon-sm"
                  aria-label={t('card.list.searchClose')}
                  onClick={() => {
                    onQueryChange('')
                    setSearching(false)
                  }}
                >
                  <XIcon />
                </InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
          </SectionSurface>
        ) : null}
        {cards.length === 0 ? (
          <SectionSurface className="p-5 md:p-6">
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <SearchIcon aria-hidden="true" />
                </EmptyMedia>
                <EmptyTitle>{t('deck.page.noMatch')}</EmptyTitle>
              </EmptyHeader>
            </Empty>
          </SectionSurface>
        ) : (
          <ul
            data-slot="section-surface"
            data-surface="raised"
            data-part="sec/rows"
            aria-label={t('card.list.label')}
            className={sectionSurfaceClassName({
              density: 'flush',
              className: 'flex flex-col divide-y divide-border overflow-hidden rounded-4xl',
            })}
          >
            {cards.map((card, index) => (
              <DeckCardRow
                key={card.id}
                part={`sec/rows/row${index === 0 ? '' : `-${index + 1}`}`}
                deckId={deckId}
                card={card}
                termLang={termLang}
                highlighted={card.id === justAdded}
                onSpeak={onSpeak === undefined ? undefined : () => onSpeak(card)}
                select={selecting ? { checked: selection.selected.has(card.id), onToggle: () => selection.onToggle(card.id) } : undefined}
              />
            ))}
          </ul>
        )}
        <div ref={endOfList} aria-hidden="true" />
        {selecting ? <CardSelectionBar selection={selection} /> : null}
      </section>
    </div>
  )
}
