import { ArrowUpDownIcon, ListChecksIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { DECK_SORT_CHOICES } from '@/features/preferences'
import { useFormFactor } from '@/shared/hooks/use-form-factor'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { SectionSurface } from '@/shared/ui'

import { DECK_FILTERS, type DeckFilter } from '../domain/deck-study-group'

import { DeckFilterSheet, type DeckListControlsProps } from './deck-filter-sheet'
import { ALL_PAIRS, sortKey, useDeckSortLabel } from './use-deck-sort-label'

export type { DeckListControlsProps } from './deck-filter-sheet'


function SortMenu({ sort, onSortChange, hiddenCount, showHidden, onShowHiddenChange }: Pick<DeckListControlsProps, 'sort' | 'onSortChange' | 'hiddenCount' | 'showHidden' | 'onShowHiddenChange'>) {
  const t = useT()
  const sortLabel = useDeckSortLabel()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger data-part="cl/btn" render={<Button variant="quiet" size="sm" className="ml-auto" />}>
        <ArrowUpDownIcon data-icon="inline-start" aria-hidden="true" />
        {sortLabel(sort)}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{t('deck.list.sort')}</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={sortKey(sort)} onValueChange={(value: string) => onSortChange(DECK_SORT_CHOICES.find((choice) => sortKey(choice) === value) ?? sort)}>
            {DECK_SORT_CHOICES.map((choice) => (
              <DropdownMenuRadioItem key={sortKey(choice)} value={sortKey(choice)}>
                {sortLabel(choice)}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
        {hiddenCount > 0 ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuCheckboxItem checked={showHidden} onCheckedChange={onShowHiddenChange}>
                {t('deck.list.showHidden', { count: hiddenCount })}
              </DropdownMenuCheckboxItem>
            </DropdownMenuGroup>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function StateChips({ filter, counts, onChange }: { filter: DeckFilter; counts: Readonly<Record<DeckFilter, number>>; onChange: (filter: DeckFilter) => void }) {
  const t = useT()
  return (
    <ToggleGroup
      aria-label={t('deck.filter.label')}
      value={[filter]}
      onValueChange={(value: string[]) => {
        const next = DECK_FILTERS.find((candidate) => candidate === value[0])
        if (next !== undefined) onChange(next)
      }}
      className="scrollbar-none max-md:basis-full max-md:overflow-x-auto md:flex-wrap"
    >
      {DECK_FILTERS.map((state) => (
        <ToggleGroupItem key={state} value={state}>
          {t(`deck.filter.${state}`)}
          {state === 'all' ? null : (
            <>
              {' '}
              <span className="tabular-nums">{counts[state]}</span>
            </>
          )}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

function ControlsBar({ flat, className, children }: { flat: boolean; className: string; children: ReactNode }) {
  if (flat) {
    return (
      <div data-part="cl" data-filter-bar="" className={className}>
        {children}
      </div>
    )
  }
  return (
    <SectionSurface data-part="cl" data-filter-bar="" density="compact" radius="lg" className={cn(className, 'px-4 py-3 md:px-5')}>
      {children}
    </SectionSurface>
  )
}

export function DeckListControls({ flat = false, ...props }: DeckListControlsProps & { flat?: boolean }) {
  const t = useT()
  const desktop = useFormFactor() === 'desktop'
  const { pairChoices, pair, onPairChange } = props
  if (!desktop) {
    return (
      <ControlsBar flat={flat} className="flex flex-wrap items-center justify-between gap-3">
        <DeckFilterSheet {...props} />
        {props.onStartSelect === undefined ? null : (
          <Button variant="quiet" size="sm" onClick={props.onStartSelect}>
            <ListChecksIcon data-icon="inline-start" aria-hidden="true" />
            {t('deck.select.start')}
          </Button>
        )}
      </ControlsBar>
    )
  }
  return (
    <ControlsBar flat={flat} className="flex flex-wrap items-center gap-3">
      <StateChips filter={props.stateFilter} counts={props.filterCounts} onChange={props.onStateFilterChange} />
      {pairChoices.length > 1 ? (
        <ToggleGroup
          data-part="cl/cl"
          aria-label={t('deck.list.pair')}
          value={[pair ?? ALL_PAIRS]}
          onValueChange={(value: string[]) => {
            const next = value[0]
            if (next !== undefined) onPairChange(next === ALL_PAIRS ? null : next)
          }}
          className="flex-wrap"
        >
          <ToggleGroupItem data-part="cl/cl/chip" value={ALL_PAIRS}>{t('deck.home.pairAllShort')}</ToggleGroupItem>
          {pairChoices.map((choice, index) => (
            <ToggleGroupItem key={choice.key} data-part={`cl/cl/chip-${index + 2}`} value={choice.key}>
              {choice.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      ) : null}
      <SortMenu {...props} />
      {props.onStartSelect === undefined ? null : (
        <Button variant="quiet" size="sm" onClick={props.onStartSelect}>
          <ListChecksIcon data-icon="inline-start" aria-hidden="true" />
          {t('deck.select.start')}
        </Button>
      )}
    </ControlsBar>
  )
}
