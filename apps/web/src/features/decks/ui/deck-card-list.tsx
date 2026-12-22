import { CheckIcon, ListFilterIcon, SearchIcon, XIcon } from 'lucide-react'
import { useId, useState, type Ref } from 'react'

import { Button } from '@/components/ui/button'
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
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { DECK_CARD_FILTERS, DECK_CARD_SORTS, type DeckCardFilter, type DeckCardSort } from '@/features/catalogue'
import type { MessageId } from '@/l10n/messages'
import { useT } from '@/shared/hooks/use-t'
import { ActionGroup, SectionSurface, sectionSurfaceClassName } from '@/shared/ui'

import type { DeckCardRowModel } from '../screens/deck-card-rows'

import { CardSelectionBar, type CardListSelection } from './card-selection-bar'
import { DeckCardRow } from './deck-card-row'

export type { CardListSelection } from './card-selection-bar'

const FILTER_LABEL: Record<DeckCardFilter, MessageId> = { due: 'card.list.filterDue', new: 'card.list.filterNew', learned: 'card.list.filterLearned', excluded: 'card.list.filterExcluded' }
const SORT_LABEL: Record<DeckCardSort, MessageId> = { original: 'card.list.sortOriginal', newest: 'card.list.sortNewest', alphabetical: 'card.list.sortAlphabetical', study: 'card.list.sortStudy' }
const NO_FILTER = { value: 'all', label: 'card.list.filterAll' } as const
const FILTERS: readonly { value: DeckCardFilter | 'all'; label: MessageId }[] = [NO_FILTER, ...DECK_CARD_FILTERS.map((value) => ({ value, label: FILTER_LABEL[value] }))]
const SORTS = DECK_CARD_SORTS.map((value) => ({ value, label: SORT_LABEL[value] }))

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
  onToggleExcluded?: (card: DeckCardRowModel) => void
  justAdded: string | null
  endOfList: Ref<HTMLDivElement>
  selection?: CardListSelection
}

export function DeckCardList(props: DeckCardListProps) {
  const t = useT()
  const { deckId, termLang, totalCards, cards, query, onQueryChange, filter, onFilterChange, sort, onSortChange, narrowed, onSpeak, onToggleExcluded, justAdded, endOfList, selection } = props
  const selecting = selection?.active === true
  const [searching, setSearching] = useState(query !== '')
  const searchId = useId()
  return (
    <TooltipProvider delay={200}>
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
              <Tooltip>
                <DropdownMenuTrigger render={<TooltipTrigger render={<Button variant="outline" size="icon-sm" aria-label={t('card.list.viewMenu')} />} />}>
                  <ListFilterIcon />
                </DropdownMenuTrigger>
                <TooltipContent>{t('card.list.viewMenu')}</TooltipContent>
              </Tooltip>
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
                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <InputGroupButton
                          size="icon-sm"
                          aria-label={t('card.list.searchClose')}
                          onClick={() => {
                            onQueryChange('')
                            setSearching(false)
                          }}
                        />
                      }
                    >
                      <XIcon />
                    </TooltipTrigger>
                    <TooltipContent>{t('card.list.searchClose')}</TooltipContent>
                  </Tooltip>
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
                  onToggleExcluded={onToggleExcluded === undefined ? undefined : () => onToggleExcluded(card)}
                  select={selecting ? { checked: selection.selected.has(card.id), onToggle: () => selection.onToggle(card.id) } : undefined}
                />
              ))}
            </ul>
          )}
          <div ref={endOfList} aria-hidden="true" />
          {selecting ? <CardSelectionBar selection={selection} /> : null}
        </section>
      </div>
    </TooltipProvider>
  )
}
