import { useState, type ReactNode } from 'react'
import { EyeIcon, EyeOffIcon, ListFilterIcon, PlusIcon, Trash2Icon, UndoIcon } from 'lucide-react'

import { Button, buttonVariants } from '@/components/ui/button'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { Empty, EmptyContent, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import type { DeckSort } from '@/features/preferences'
import { useT } from '@/shared/hooks/use-t'
import { useFormFactor } from '@/shared/hooks/use-form-factor'
import { AppLink, HUB_STAGE_ACTION, StageNotice } from '@/shared/ui'

import type { DeckNode } from '../domain/deck-list-model'
import type { DeckFilter } from '../domain/deck-study-group'
import type { LibraryPlan } from '../screens/library-plan'

import { DeckCoverTile } from './deck-cover-tile'
import { DeckFilterSheet } from './deck-filter-sheet'
import { DeckHubBar, DeckHubHead } from './deck-hub-head'
import { DeckHubStage, DeckHubStageSkeleton, type DeckHubStageCard } from './deck-hub-stage'
import { DeckListControls } from './deck-list-controls'
import { DeckStartWays } from './deck-start-ways'
import { DeckTile } from './deck-tile'
import { SelectionBar } from './selection-bar'

export interface DeckListSelection {
  active: boolean
  selected: ReadonlySet<string>
  count: number
  allSelected: boolean
  busy: boolean
  onStart: (deckId?: string) => void
  onToggle: (deckId: string) => void
  onDone: () => void
  onSelectAll: () => void
  onClear: () => void
  onHide: () => void
  onShow: () => void
  onRelearn: () => void
  onDelete: () => void
}

export interface DeckListViewProps {
  status: 'loading' | 'error' | 'ready'
  onRetry: () => void
  decks: readonly DeckNode[]
  rootCount: number
  pairChoices: readonly { key: string; label: string }[]
  pair: string | null
  onPairChange: (pair: string | null) => void
  sort: DeckSort
  onSortChange: (sort: DeckSort) => void
  hiddenCount: number
  showHidden: boolean
  onShowHiddenChange: (show: boolean) => void
  plan: LibraryPlan
  coverTerms: ReadonlyMap<string, readonly string[]>
  stageCard: DeckHubStageCard | null
  renderMenu?: (deck: DeckNode) => ReactNode
  selection?: DeckListSelection
  stateFilter: DeckFilter
  onStateFilterChange: (filter: DeckFilter) => void
  filterCounts: Readonly<Record<DeckFilter, number>>
}

const COVER_GRID = 'grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 md:gap-x-6 md:gap-y-10 lg:grid-cols-4 large-type:md:grid-cols-2 large-type:lg:grid-cols-3'
const ROW_LIST = 'divide-y divide-border border-y border-border'

function DeckListSkeleton({ covers }: { covers: boolean }) {
  if (covers) {
    return (
      <ul aria-hidden="true" className={COVER_GRID}>
        {[0, 1, 2, 3].map((index) => (
          <li key={index} className="flex flex-col gap-3">
            <Skeleton className="h-48" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
          </li>
        ))}
      </ul>
    )
  }
  return (
    <ul aria-hidden="true" className={ROW_LIST}>
      {[0, 1, 2, 3].map((index) => (
        <li key={index} className="flex min-h-20 items-center gap-3.5 py-3.5">
          <Skeleton className="size-16" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-3/5" />
            <Skeleton className="h-3 w-2/5" />
          </div>
        </li>
      ))}
    </ul>
  )
}

function DeckListError({ onRetry }: { onRetry: () => void }) {
  const t = useT()
  return <StageNotice kind="error" title={t('deck.list.errorTitle')} body={t('common.localReadError')} onRetry={onRetry} />
}

function DeckListEmpty() {
  const t = useT()
  return (
    <StageNotice
      title={t('deck.list.emptyTitle')}
      body={t('deck.list.emptyBody')}
      illustration="ST-C-DECK-LIST-EMPTY"
      action={
        <AppLink to="/decks/new" data-part="band/btn" data-primary-action="" className={buttonVariants({ size: 'lg', className: HUB_STAGE_ACTION })}>
          <PlusIcon data-icon="inline-start" aria-hidden="true" />
          {t('deck.list.create')}
        </AppLink>
      }
    />
  )
}

function tileSelection(selection: DeckListSelection | undefined, deckId: string) {
  if (selection === undefined) return undefined
  return { active: selection.active, checked: selection.selected.has(deckId), onToggle: () => selection.onToggle(deckId), onLongPress: () => selection.onStart(deckId) }
}

function DeckSelectionBar({ selection }: { selection: DeckListSelection }) {
  const t = useT()
  const none = selection.count === 0 || selection.busy
  return (
    <SelectionBar
      label={t('deck.select.label')}
      countText={t('deck.select.selected', { count: selection.count })}
      allSelected={selection.allSelected}
      onDone={selection.onDone}
      onSelectAll={selection.onSelectAll}
      onClear={selection.onClear}
      actions={
        <>
          <Button variant="outline" size="sm" disabled={none} onClick={selection.onHide}>
            <EyeOffIcon data-icon="inline-start" aria-hidden="true" />
            {t('deck.select.hide')}
          </Button>
          <Button variant="outline" size="sm" disabled={none} onClick={selection.onDelete}>
            <Trash2Icon data-icon="inline-start" aria-hidden="true" />
            {t('deck.select.delete')}
          </Button>
        </>
      }
      moreTitle={t('deck.select.menuTitle')}
      more={
        <>
          <DropdownMenuItem disabled={none} onClick={selection.onRelearn}>
            <UndoIcon aria-hidden="true" />
            {t('deck.select.relearn')}
          </DropdownMenuItem>
          <DropdownMenuItem disabled={none} onClick={selection.onShow}>
            <EyeIcon aria-hidden="true" />
            {t('deck.select.show')}
          </DropdownMenuItem>
        </>
      }
    />
  )
}

const DECK_PAGE_SIZE = 12

function FilteredEmpty(props: DeckListViewProps) {
  const t = useT()
  return (
    <Empty className="py-6 md:py-10">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <ListFilterIcon aria-hidden="true" />
        </EmptyMedia>
        <EmptyTitle>{t('deck.filter.empty')}</EmptyTitle>
      </EmptyHeader>
      {props.stateFilter !== 'all' || props.pair !== null ? (
        <EmptyContent>
          <Button
            variant="outline"
            onClick={() => {
              props.onStateFilterChange('all')
              props.onPairChange(null)
            }}
          >
            {t('deck.filter.reset')}
          </Button>
        </EmptyContent>
      ) : null}
    </Empty>
  )
}

function DeckLibrary(props: DeckListViewProps & { covers: boolean }) {
  const t = useT()
  const { decks, pairChoices, pair, plan, covers, selection } = props
  const filterKey = `${props.stateFilter}|${pair ?? ''}|${props.sort}|${props.showHidden}`
  const [paging, setPaging] = useState({ key: filterKey, count: DECK_PAGE_SIZE })
  const shownCount = paging.key === filterKey ? paging.count : DECK_PAGE_SIZE
  const visibleDecks = decks.slice(0, shownCount)
  const remaining = decks.length - visibleDecks.length
  const pairLabel = pairChoices.find((choice) => choice.key === pair)?.label ?? t('deck.home.library.all')
  const startSelect = selection === undefined || selection.active ? undefined : () => selection.onStart()
  return (
    <>
      <DeckHubStage plan={plan} label={pairLabel} card={props.stageCard} />
      <section aria-label={t('deck.home.all')} className="flex min-w-0 flex-col gap-4 md:gap-6">
        {covers ? (
          <DeckListControls flat {...props} onStartSelect={startSelect} />
        ) : (
          <DeckHubBar
            filters={
              <DeckFilterSheet
                compact
                pairChoices={pairChoices}
                pair={pair}
                onPairChange={props.onPairChange}
                sort={props.sort}
                onSortChange={props.onSortChange}
                hiddenCount={props.hiddenCount}
                showHidden={props.showHidden}
                onShowHiddenChange={props.onShowHiddenChange}
                stateFilter={props.stateFilter}
                onStateFilterChange={props.onStateFilterChange}
                filterCounts={props.filterCounts}
                onSelectDecks={startSelect}
              />
            }
          />
        )}
        {decks.length === 0 ? (
          <FilteredEmpty {...props} />
        ) : (
          <>
            <ul data-part="g4" aria-label={t('deck.home.all')} className={covers ? COVER_GRID : ROW_LIST}>
              {visibleDecks.map((deck, index) => {
                const tile = {
                  part: `g4/cvw${index === 0 ? '' : `-${index + 1}`}`,
                  deck,
                  menu: selection?.active === true ? undefined : props.renderMenu?.(deck),
                  selection: tileSelection(selection, deck.id),
                }
                return covers ? <DeckCoverTile key={deck.id} {...tile} /> : <DeckTile key={deck.id} flat {...tile} />
              })}
            </ul>
            {remaining > 0 ? (
              <div className="flex justify-center pt-2">
                <Button type="button" variant="outline" onClick={() => setPaging({ key: filterKey, count: shownCount + DECK_PAGE_SIZE })}>
                  {t('deck.list.more', { count: remaining })}
                </Button>
              </div>
            ) : null}
          </>
        )}
        {selection?.active === true ? <DeckSelectionBar selection={selection} /> : null}
      </section>
    </>
  )
}

function hubContent(props: DeckListViewProps, covers: boolean): ReactNode {
  if (props.status === 'error') {
    return (
      <>
        <DeckListError onRetry={props.onRetry} />
        {covers ? null : <DeckHubBar />}
      </>
    )
  }
  if (props.status === 'loading') {
    return (
      <>
        <DeckHubStageSkeleton />
        {covers ? null : <DeckHubBar />}
        <DeckListSkeleton covers={covers} />
      </>
    )
  }
  if (props.rootCount === 0 && props.hiddenCount === 0) {
    return (
      <>
        <DeckListEmpty />
        {covers ? null : <DeckHubBar />}
        <DeckStartWays />
      </>
    )
  }
  return <DeckLibrary {...props} covers={covers} />
}

export function DeckListView(props: DeckListViewProps) {
  const t = useT()
  const covers = useFormFactor() === 'desktop'
  return (
    <div data-launch-state={props.status} className="flex flex-1 flex-col bg-background">
      <div className="mx-auto flex w-full max-w-312 min-w-0 flex-col gap-6 px-4 pt-4 pb-14 md:gap-10 md:px-6 md:pt-7 md:pb-16">
        {covers ? <DeckHubHead /> : <h1 data-part="ph/h1" className="type-display sr-only">{t('deck.home.title')}</h1>}
        {hubContent(props, covers)}
      </div>
    </div>
  )
}
