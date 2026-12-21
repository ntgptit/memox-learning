import { PlusIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { useT } from '@/shared/hooks/use-t'
import type { TableState } from '@/shared/lib/table-state'
import { DataTable, DataTableRowView, DataTableFilter, DataTablePager, DataTableRowFacts, DataTableRowMenu, DataTableSearch, DataTableSort, DataTableToolbar, type DataTableColumn, type DataTableStatus } from '@/shared/ui'

import type { ContentTag } from '../data/content-admin'
import { TAG_KINDS } from '../domain/content-draft'
import { CONTENT_STATES, TAGS_TABLE } from '../domain/content-table'

import { ArchivedBadge, ContentPage } from './content-page'

export interface TableViewProps<Row> {
  status: DataTableStatus
  rows: readonly Row[]
  total: number
  refreshing: boolean
  query: TableState
  onQueryChange: (change: Partial<TableState>) => void
  onClear: () => void
  onRetry: () => void
  onAdd: () => void
  onView: (row: Row) => void
  onEdit: (row: Row) => void
  onArchive: (row: Row) => void
  dialog: ReactNode
}

export function TaxonomyRowMenu<Row extends { name: string; archived: boolean }>({ row, onView, onEdit, onArchive }: { row: Row; onView: (row: Row) => void; onEdit: (row: Row) => void; onArchive: (row: Row) => void }) {
  const t = useT()
  return (
    <DataTableRowMenu label={t('admin.content.actionsOf', { name: row.name })}>
      <DropdownMenuItem onClick={() => onView(row)}>{t('common.table.view')}</DropdownMenuItem>
      <DropdownMenuItem onClick={() => onEdit(row)}>{t('admin.content.edit')}</DropdownMenuItem>
      <DropdownMenuItem variant={row.archived ? 'default' : 'destructive'} onClick={() => onArchive(row)}>
        {t(row.archived ? 'admin.content.restore' : 'admin.content.archive')}
      </DropdownMenuItem>
    </DataTableRowMenu>
  )
}

function TagFacts({ tag }: { tag: ContentTag }) {
  const t = useT()
  return (
    <DataTableRowFacts
      items={[
        { label: t('admin.content.tags.kind'), value: t(`admin.content.kinds.${tag.kind}`) },
        { label: t('admin.content.tags.slug'), value: tag.slug },
        { label: t('admin.content.state.heading'), value: t(tag.archived ? 'admin.content.archivedBadge' : 'admin.content.state.active') },
      ]}
    />
  )
}

export function TagsView({ status, rows, total, refreshing, query, onQueryChange, onClear, onRetry, onAdd, onView, onEdit, onArchive, dialog }: TableViewProps<ContentTag>) {
  const t = useT()
  const menu = (tag: ContentTag) => <TaxonomyRowMenu row={tag} onView={onView} onEdit={onEdit} onArchive={onArchive} />
  const columns: DataTableColumn<ContentTag>[] = [
    { id: 'name', header: t('admin.content.name'), sortKey: 'name', cell: (tag) => <span data-free-name="" className="block min-w-32 text-balance whitespace-normal type-item text-foreground">{tag.name}</span> },
    { id: 'kind', header: t('admin.content.tags.kind'), sortKey: 'kind', cell: (tag) => t(`admin.content.kinds.${tag.kind}`) },
    { id: 'slug', header: t('admin.content.tags.slug'), sortKey: 'slug', minWidth: 'xl', cell: (tag) => <span className="text-muted-foreground">{tag.slug}</span> },
    { id: 'state', header: t('admin.content.state.heading'), cell: (tag) => <ArchivedBadge archived={tag.archived} /> },
    { id: 'actions', header: t('common.table.actions'), align: 'end', cell: menu },
  ]
  const kindItems = [{ value: null, label: t('admin.content.tags.allKinds') }, ...TAG_KINDS.map((kind) => ({ value: kind, label: t(`admin.content.kinds.${kind}`) }))]
  const stateItems = [{ value: null, label: t('admin.content.state.all') }, ...CONTENT_STATES.map((state) => ({ value: state, label: t(state === 'active' ? 'admin.content.state.active' : 'admin.content.archivedBadge') }))]
  const setFilter = (id: string, value: string | null) => {
    const { [id]: _dropped, ...rest } = query.filters
    onQueryChange({ filters: value === null ? rest : { ...rest, [id]: value } })
  }
  const sorted = query.sort.key !== TAGS_TABLE.defaultSort.key || query.sort.dir !== TAGS_TABLE.defaultSort.dir
  const sortColumns = columns.flatMap((column) => (column.sortKey === undefined ? [] : [{ key: column.sortKey, label: column.header }]))
  return (
    <ContentPage
      page="tags"
      density="compact"
      action={
        <Button onClick={onAdd}>
          <PlusIcon data-icon="inline-start" aria-hidden="true" />
          {t('admin.content.tags.add')}
        </Button>
      }
    >
      <DataTableToolbar
        search={<DataTableSearch value={query.search} label={t('admin.content.tags.search')} onSearch={(search) => onQueryChange({ search })} />}
        activeCount={Object.keys(query.filters).length + (sorted ? 1 : 0)}
        onClear={query.search !== '' || Object.keys(query.filters).length > 0 ? onClear : undefined}
      >
        <DataTableFilter label={t('admin.content.tags.kind')} value={query.filters.kind ?? null} items={kindItems} onChange={(value) => setFilter('kind', value)} />
        <DataTableFilter label={t('admin.content.state.heading')} value={query.filters.state ?? null} items={stateItems} onChange={(value) => setFilter('state', value)} />
        <DataTableSort columns={sortColumns} sort={query.sort} onSortChange={(sort) => onQueryChange({ sort })} />
      </DataTableToolbar>
      <DataTable
        label={t('admin.content.tags.title')}
        density="compact"
        columns={columns}
        rows={rows}
        rowKey={(tag) => tag.id}
        phoneRow={(tag, sort) => (
          <div className="flex min-w-0 items-center gap-3 py-2 pr-2 pl-4">
            <div className="flex min-w-0 flex-1 flex-col gap-1 py-1.5">
              <span data-free-name="" className="text-pretty type-item text-foreground">{tag.name}</span>
              <span className="text-pretty type-meta text-muted-foreground">{sort?.key === 'slug' ? tag.slug : t(`admin.content.kinds.${tag.kind}`)}</span>
              {tag.archived ? (
                <span className="flex">
                  <ArchivedBadge archived />
                </span>
              ) : null}
            </div>
            {menu(tag)}
          </div>
        )}
        status={status}
        refreshing={refreshing}
        sort={query.sort}
        onSort={(key) => onQueryChange({ sort: { key, dir: query.sort.key === key && query.sort.dir === 'asc' ? 'desc' : 'asc' } })}
        emptyLabel={t('admin.content.tags.empty')}
        errorLabel={t('admin.content.loadFailed')}
        onRetry={onRetry}
      />
      {status === 'ready' && total > 0 ? (
        <DataTablePager page={query.page} size={query.size} total={total} noun={t('admin.content.tags.noun')} onPageChange={(page) => onQueryChange({ page })} onSizeChange={(size) => onQueryChange({ size })} />
      ) : null}
      {dialog}
    </ContentPage>
  )
}

export function TagRowView({ tag, onClose }: { tag: ContentTag; onClose: () => void }) {
  return (
    <DataTableRowView open onOpenChange={(open) => !open && onClose()} title={tag.name}>
      <TagFacts tag={tag} />
    </DataTableRowView>
  )
}
