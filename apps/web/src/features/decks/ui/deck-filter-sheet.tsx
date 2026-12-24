import { ListChecksIcon, ListFilterIcon } from 'lucide-react'
import { useId, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { Sheet, SheetBody, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { DECK_SORT_CHOICES, DEFAULT_DECK_SORT, type DeckSort } from '@/features/preferences'
import { useT } from '@/shared/hooks/use-t'

import { DECK_FILTERS, type DeckFilter } from '../domain/deck-study-group'

import { ALL_PAIRS, sortKey, useDeckSortLabel } from './use-deck-sort-label'

export interface DeckListControlsProps {
  pairChoices: readonly { key: string; label: string }[]
  pair: string | null
  onPairChange: (pair: string | null) => void
  sort: DeckSort
  onSortChange: (sort: DeckSort) => void
  hiddenCount: number
  showHidden: boolean
  onShowHiddenChange: (show: boolean) => void
  stateFilter: DeckFilter
  onStateFilterChange: (filter: DeckFilter) => void
  filterCounts: Readonly<Record<DeckFilter, number>>
  onStartSelect?: () => void
}


type FilterSheetProps = Omit<DeckListControlsProps, 'onStartSelect'>

function activeCount({ stateFilter, pair, sort, showHidden }: FilterSheetProps): number {
  return [stateFilter !== 'all', pair !== null, sortKey(sort) !== sortKey(DEFAULT_DECK_SORT), showHidden].filter(Boolean).length
}

export function DeckFilterSheet({ compact = false, onSelectDecks, ...props }: FilterSheetProps & { compact?: boolean; onSelectDecks?: () => void }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const sortLabel = useDeckSortLabel()
  const hiddenId = useId()
  const { pairChoices, pair, onPairChange, sort, onSortChange, hiddenCount, showHidden, onShowHiddenChange, stateFilter, onStateFilterChange, filterCounts } = props
  const count = activeCount(props)
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      {compact ? (
        <SheetTrigger render={<Button variant="quiet" size="icon" className="relative" aria-label={count === 0 ? t('deck.filter.label') : t('deck.filter.labelActive', { count })} />}>
          <ListFilterIcon aria-hidden="true" />
          {count === 0 ? null : (
            <span className="absolute -top-1 -right-1 rounded-full bg-background p-0.5">
              <span data-chip="" className="grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 type-label text-accent-foreground tabular-nums">{count}</span>
            </span>
          )}
        </SheetTrigger>
      ) : (
        <SheetTrigger render={<Button variant="outline" size="sm" aria-label={count === 0 ? t('deck.filter.label') : t('deck.filter.labelActive', { count })} />}>
          <ListFilterIcon data-icon="inline-start" aria-hidden="true" />
          {t('deck.filter.label')}
          {count === 0 ? null : <Badge variant="secondary">{count}</Badge>}
        </SheetTrigger>
      )}
      <SheetContent side="bottom" closeLabel={t('common.close')}>
        <SheetHeader>
          <SheetTitle>{t('deck.filter.label')}</SheetTitle>
        </SheetHeader>
        <SheetBody className="gap-6">
          <FieldSet>
            <FieldLegend variant="label">{t('deck.filter.state')}</FieldLegend>
            <ToggleGroup
              value={[stateFilter]}
              onValueChange={(value: string[]) => {
                const next = DECK_FILTERS.find((candidate) => candidate === value[0])
                if (next !== undefined) onStateFilterChange(next)
              }}
              className="flex-wrap"
            >
              {DECK_FILTERS.map((state) => (
                <ToggleGroupItem key={state} value={state}>
                  {t(`deck.filter.${state}`)}
                  {state === 'all' ? null : (
                    <>
                      {' '}
                      <span className="tabular-nums">{filterCounts[state]}</span>
                    </>
                  )}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </FieldSet>
          {pairChoices.length > 1 ? (
            <FieldSet>
              <FieldLegend variant="label">{t('deck.list.pair')}</FieldLegend>
              <ToggleGroup
                value={[pair ?? ALL_PAIRS]}
                onValueChange={(value: string[]) => {
                  const next = value[0]
                  if (next !== undefined) onPairChange(next === ALL_PAIRS ? null : next)
                }}
                className="flex-wrap"
              >
                <ToggleGroupItem value={ALL_PAIRS}>{t('deck.home.pairAllShort')}</ToggleGroupItem>
                {pairChoices.map((choice) => (
                  <ToggleGroupItem key={choice.key} value={choice.key}>
                    {choice.label}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </FieldSet>
          ) : null}
          <FieldSet>
            <FieldLegend variant="label">{t('deck.list.sort')}</FieldLegend>
            <ToggleGroup
              value={[sortKey(sort)]}
              onValueChange={(value: string[]) => {
                const next = DECK_SORT_CHOICES.find((choice) => sortKey(choice) === value[0])
                if (next !== undefined) onSortChange(next)
              }}
              className="flex-wrap"
            >
              {DECK_SORT_CHOICES.map((choice) => (
                <ToggleGroupItem key={sortKey(choice)} value={sortKey(choice)}>
                  {sortLabel(choice)}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </FieldSet>
          {hiddenCount > 0 ? (
            <Field orientation="horizontal">
              <Checkbox id={hiddenId} checked={showHidden} onCheckedChange={(checked: boolean) => onShowHiddenChange(checked)} />
              <FieldLabel htmlFor={hiddenId}>{t('deck.list.showHidden', { count: hiddenCount })}</FieldLabel>
            </Field>
          ) : null}
          {onSelectDecks === undefined ? null : (
            <Button
              variant="outline"
              className="self-start"
              onClick={() => {
                setOpen(false)
                onSelectDecks()
              }}
            >
              <ListChecksIcon data-icon="inline-start" aria-hidden="true" />
              {t('deck.select.start')}
            </Button>
          )}
        </SheetBody>
      </SheetContent>
    </Sheet>
  )
}
