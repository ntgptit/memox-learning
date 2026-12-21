import { ChevronRightIcon, FileUpIcon, PlusIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { useIntl } from 'react-intl'

import { Button } from '@/components/ui/button'
import { useT } from '@/shared/hooks/use-t'
import type { TableState } from '@/shared/lib/table-state'
import { ActionGroup, AppLink, DataTable, type DataTableColumn, DataTableFilter, DataTablePager, DataTableSearch, DataTableSort, type DataTableStatus, DataTableToolbar } from '@/shared/ui'

import type { CuratedRoot } from '../data/curated-roots-admin'
import { deckTitle } from '../domain/curated-deck'
import { DECK_STATUSES, DECKS_TABLE } from '../domain/curated-table'

import { ContentPage } from './content-page'
import { CuratedStatusBadge } from './curated-status-badge'

export interface CuratedDecksViewProps {
  status: DataTableStatus
  rows: readonly CuratedRoot[]
  total: number
  refreshing: boolean
  query: TableState
  onQueryChange: (change: Partial<TableState>) => void
  onClear: () => void
  onRetry: () => void
  languagesOf: (row: CuratedRoot) => string
  canAdd: boolean
  onAdd: () => void
  onImportTree: () => void
  dialog: ReactNode
}

export function CuratedDecksView({ status, rows, total, refreshing, query, onQueryChange, onClear, onRetry, languagesOf, canAdd, onAdd, onImportTree, dialog }: CuratedDecksViewProps) {
  const t = useT()
  const { formatDate } = useIntl()
  const date = (iso: string) => formatDate(iso, { day: 'numeric', month: 'numeric', year: 'numeric' })
  const countLine = (row: CuratedRoot) => [t('admin.decks.cardCount', { count: row.cards }), ...(row.subDecks > 0 ? [t('admin.decks.subDeckCount', { count: row.subDecks })] : [])].join(' · ')
  const columns: DataTableColumn<CuratedRoot>[] = [
    {
      id: 'name',
      header: t('admin.content.name'),
      sortKey: 'name',
      cell: (row) => (
        <AppLink to="/admin/content/decks/$deckId" params={{ deckId: row.deck.id }} data-free-name="" className="block w-fit min-w-32 rounded-md text-balance whitespace-normal type-item text-foreground underline-offset-4 hover:underline">
          {deckTitle(row.deck)}
        </AppLink>
      ),
    },
    { id: 'languages', header: t('admin.decks.languages'), minWidth: 'xl', cell: (row) => <span className="whitespace-nowrap text-muted-foreground">{languagesOf(row)}</span> },
    { id: 'status', header: t('admin.content.state.heading'), cell: (row) => <CuratedStatusBadge status={row.deck.status} /> },
    { id: 'cards', header: t('admin.decks.structure'), sortKey: 'cards', align: 'end', cell: (row) => <span className="whitespace-nowrap">{countLine(row)}</span> },
    { id: 'updated', header: t('admin.decks.updatedHeading'), sortKey: 'updated', cell: (row) => date(row.deck.updatedAt) },
  ]
  const statusItems = [{ value: null, label: t('admin.content.state.all') }, ...DECK_STATUSES.map((value) => ({ value, label: t(`admin.decks.statuses.${value}`) }))]
  const sorted = query.sort.key !== DECKS_TABLE.defaultSort.key || query.sort.dir !== DECKS_TABLE.defaultSort.dir
  const sortColumns = columns.flatMap((column) => (column.sortKey === undefined ? [] : [{ key: column.sortKey, label: column.header }]))
  return (
    <ContentPage
      page="decks"
      action={
        <ActionGroup className="gap-2 md:w-auto">
          <Button variant="outline" onClick={onImportTree} disabled={!canAdd}>
            <FileUpIcon data-icon="inline-start" aria-hidden="true" />
            {t('admin.treeImport.open')}
          </Button>
          <Button onClick={onAdd} disabled={!canAdd}>
            <PlusIcon data-icon="inline-start" aria-hidden="true" />
            {t('admin.decks.add')}
          </Button>
        </ActionGroup>
      }
    >
      <DataTableToolbar
        search={<DataTableSearch value={query.search} label={t('admin.decks.search')} onSearch={(search) => onQueryChange({ search })} />}
        activeCount={Object.keys(query.filters).length + (sorted ? 1 : 0)}
        onClear={query.search !== '' || Object.keys(query.filters).length > 0 ? onClear : undefined}
      >
        <DataTableFilter label={t('admin.content.state.heading')} value={query.filters.status ?? null} items={statusItems} onChange={(value) => onQueryChange({ filters: value === null ? {} : { status: value } })} />
        <DataTableSort columns={sortColumns} sort={query.sort} onSortChange={(sort) => onQueryChange({ sort })} />
      </DataTableToolbar>
      <DataTable
        label={t('admin.decks.title')}
        columns={columns}
        rows={rows}
        rowKey={(row) => row.deck.id}
        phoneRow={(row, sort) => (
          <AppLink to="/admin/content/decks/$deckId" params={{ deckId: row.deck.id }} className="flex w-full min-w-0 items-center gap-3 px-4 py-3.5">
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span data-free-name="" className="text-pretty break-words type-item text-foreground">{deckTitle(row.deck)}</span>
              <span className="text-balance break-words type-meta text-muted-foreground tabular-nums">{[countLine(row), ...(sort?.key === 'updated' ? [date(row.deck.updatedAt)] : [])].join(' · ')}</span>
              <span className="flex flex-wrap">
                <CuratedStatusBadge status={row.deck.status} />
              </span>
            </span>
            <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0 text-link" />
          </AppLink>
        )}
        status={status}
        refreshing={refreshing}
        sort={query.sort}
        onSort={(key) => onQueryChange({ sort: { key, dir: query.sort.key === key && query.sort.dir === 'asc' ? 'desc' : 'asc' } })}
        emptyLabel={t('admin.decks.empty')}
        errorLabel={t('admin.content.loadFailed')}
        onRetry={onRetry}
      />
      {status === 'ready' && total > 0 ? (
        <DataTablePager page={query.page} size={query.size} total={total} noun={t('admin.decks.noun')} onPageChange={(page) => onQueryChange({ page })} onSizeChange={(size) => onQueryChange({ size })} />
      ) : null}
      {dialog}
    </ContentPage>
  )
}
