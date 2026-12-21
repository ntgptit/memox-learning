import { useState, type ReactNode } from 'react'
import { EyeIcon, EyeOffIcon, ListFilterIcon, PlusIcon, Trash2Icon, UndoIcon } from 'lucide-react'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button, buttonVariants } from '@/components/ui/button'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import type { DeckSort } from '@/features/preferences'
import { useT } from '@/shared/hooks/use-t'
import { ActionGroup, AppLink, CoverIllustration, DECK_TILE_GRID, EMPTY_STATE_ILLUSTRATION } from '@/shared/ui'

import type { DeckNode } from '../domain/deck-list-model'
import type { DeckFilter } from '../domain/deck-study-group'
import type { LibraryPlan } from '../screens/library-plan'

import { DeckListControls } from './deck-list-controls'
import { DeckListStage } from './deck-list-stage'
import { DeckTile } from './deck-tile'
import { LibraryBand } from './library-band'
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
  renderMenu?: (deck: DeckNode) => ReactNode
  selection?: DeckListSelection
  stateFilter: DeckFilter
  onStateFilterChange: (filter: DeckFilter) => void
  filterCounts: Readonly<Record<DeckFilter, number>>
}

function DeckListMist() {
  return <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-24 h-120 bg-linear-to-b from-muted/60 via-surface-tint/60 to-transparent" />
}

function DeckGridSkeleton() {
  return (
    <ul aria-hidden="true" className="grid grid-cols-2 large-type:max-md:grid-cols-1 gap-x-4 gap-y-8 md:grid-cols-3 md:gap-x-6 md:gap-y-10 lg:grid-cols-4">
      {[0, 1, 2, 3].map((index) => (
        <li key={index} className="flex flex-col gap-3 rounded-3xl border border-border bg-surface-raised p-4 shadow-card-rest">
          <Skeleton className="aspect-7/5" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-3 w-1/2" />
        </li>
      ))}
    </ul>
  )
}

function DeckListEmpty() {
  const t = useT()
  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia>
          <CoverIllustration illustrationKey={EMPTY_STATE_ILLUSTRATION['ST-C-DECK-LIST-EMPTY']} seed="ST-C-DECK-LIST-EMPTY" className="size-28" />
        </EmptyMedia>
        <EmptyTitle>{t('deck.list.emptyTitle')}</EmptyTitle>
        <EmptyDescription>{t('deck.list.emptyBody')}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent className="gap-2">
        <AppLink to="/decks/new" className={buttonVariants({ size: 'lg' })}>
          <PlusIcon data-icon="inline-start" aria-hidden="true" />
          {t('deck.list.create')}
        </AppLink>
        <ActionGroup className="justify-center gap-4">
          <AppLink to="/decks/import" className={buttonVariants({ variant: 'outline' })}>
            {t('deck.home.importShort')}
          </AppLink>
          <AppLink to="/curated" className={buttonVariants({ variant: 'outline' })}>
            {t('curated.title')}
          </AppLink>
        </ActionGroup>
      </EmptyContent>
    </Empty>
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

export function DeckListView(props: DeckListViewProps) {
  const t = useT()
  const { status, decks, rootCount, pairChoices, pair, plan } = props
  const filterKey = `${props.stateFilter}|${pair ?? ''}|${props.sort}|${props.showHidden}`
  const [paging, setPaging] = useState({ key: filterKey, count: DECK_PAGE_SIZE })
  const shownCount = paging.key === filterKey ? paging.count : DECK_PAGE_SIZE
  const visibleDecks = decks.slice(0, shownCount)
  const remaining = decks.length - visibleDecks.length
  const pairLabel = pairChoices.find((choice) => choice.key === pair)?.label ?? t('deck.home.library.all')
  const isEmptyLibrary = status === 'ready' && rootCount === 0 && props.hiddenCount === 0
  const tray =
    status === 'loading' ? (
      <div aria-hidden="true" className="overflow-hidden rounded-3xl border border-border bg-surface-raised shadow-popover-elevated md:rounded-4xl">
        <Skeleton className="h-24 md:h-28" />
      </div>
    ) : status === 'ready' && !isEmptyLibrary ? (
      <LibraryBand plan={plan} label={pairLabel} />
    ) : null
  return (
    <div data-launch-state={status} className="relative isolate flex flex-col bg-surface-tint">
      <DeckListMist />
      <DeckListStage showSummary={status === 'ready' && rootCount > 0} rootCount={rootCount} tray={tray} />
      <div className="relative mx-auto flex w-full max-w-312 flex-col gap-8 px-4 pt-8 pb-16 md:gap-10 md:px-6 md:pt-10">
        {status === 'error' ? (
          <Alert variant="destructive">
            <AlertTitle>{t('deck.list.errorTitle')}</AlertTitle>
            <AlertDescription>{t('deck.list.errorBody')}</AlertDescription>
          </Alert>
        ) : status === 'loading' ? (
          <div role="status" aria-busy="true" aria-label={t('common.loading')} className="flex flex-col gap-8">
            <DeckGridSkeleton />
          </div>
        ) : isEmptyLibrary ? (
          <div className="rounded-4xl border border-border bg-surface-raised p-6 shadow-card-rest md:p-10">
            <DeckListEmpty />
          </div>
        ) : (
          <>
            <DeckListControls {...props} onStartSelect={props.selection === undefined || props.selection.active ? undefined : () => props.selection?.onStart()} />
            {decks.length === 0 ? (
              <div className="rounded-4xl border border-border bg-surface-raised p-6 shadow-card-rest md:p-10">
                <Empty>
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
              </div>
            ) : (
              <>
                <ul data-part="g4" aria-label={t('deck.home.all')} className={DECK_TILE_GRID}>
                  {visibleDecks.map((deck, index) => (
                    <DeckTile
                      key={deck.id}
                      part={`g4/cvw${index === 0 ? '' : `-${index + 1}`}`}
                      deck={deck}
                      terms={props.coverTerms.get(deck.id)}
                      menu={props.selection?.active === true ? undefined : props.renderMenu?.(deck)}
                      selection={tileSelection(props.selection, deck.id)}
                    />
                  ))}
                </ul>
                {remaining > 0 ? (
                  <div className="flex justify-center pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setPaging({ key: filterKey, count: shownCount + DECK_PAGE_SIZE })}
                    >
                      {t('deck.list.more', { count: remaining })}
                    </Button>
                  </div>
                ) : null}
              </>
            )}
            {props.selection?.active === true ? <DeckSelectionBar selection={props.selection} /> : null}
          </>
        )}
      </div>
    </div>
  )
}
