import { PlusIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { useT } from '@/shared/hooks/use-t'
import { DataTable, DataTableRowView, DataTableFilter, DataTablePager, DataTableRowFacts, DataTableSearch, DataTableSort, DataTableToolbar, type DataTableColumn } from '@/shared/ui'

import type { ContentSource } from '../data/content-admin'
import { LICENSES } from '../domain/content-draft'
import { CONTENT_STATES, SOURCES_TABLE } from '../domain/content-table'

import { ArchivedBadge, ContentPage } from './content-page'
import { TaxonomyRowMenu, type TableViewProps } from './tags-view'

function SourceFacts({ source }: { source: ContentSource }) {
  const t = useT()
  return (
    <DataTableRowFacts
      items={[
        { label: t('admin.content.sources.author'), value: source.author ?? '—' },
        { label: t('admin.content.sources.url'), value: source.url ?? '—' },
        { label: t('admin.content.sources.license'), value: t(`admin.content.licenses.${source.license}`) },
        { label: t('admin.content.sources.licenseNote'), value: source.licenseNote ?? '—' },
        { label: t('admin.content.state.heading'), value: t(source.archived ? 'admin.content.archivedBadge' : 'admin.content.state.active') },
      ]}
    />
  )
}

export function SourcesView({ status, rows, total, refreshing, query, onQueryChange, onClear, onRetry, onAdd, onView, onEdit, onArchive, dialog }: TableViewProps<ContentSource>) {
  const t = useT()
  const menu = (source: ContentSource) => <TaxonomyRowMenu row={source} onView={onView} onEdit={onEdit} onArchive={onArchive} />
  const columns: DataTableColumn<ContentSource>[] = [
    { id: 'name', header: t('admin.content.name'), sortKey: 'name', cell: (source) => <span data-free-name="" className="block min-w-32 text-balance whitespace-normal type-item text-foreground">{source.name}</span> },
    { id: 'author', header: t('admin.content.sources.author'), sortKey: 'author', minWidth: 'xl', cell: (source) => <span data-free-name="" className="block min-w-24 text-balance whitespace-normal text-muted-foreground">{source.author ?? '—'}</span> },
    { id: 'license', header: t('admin.content.sources.license'), sortKey: 'license', cell: (source) => t(`admin.content.licenses.${source.license}`) },
    { id: 'state', header: t('admin.content.state.heading'), cell: (source) => <ArchivedBadge archived={source.archived} /> },
    { id: 'actions', header: t('common.table.actions'), align: 'end', cell: menu },
  ]
  const licenseItems = [{ value: null, label: t('admin.content.sources.allLicenses') }, ...LICENSES.map((license) => ({ value: license, label: t(`admin.content.licenses.${license}`) }))]
  const stateItems = [{ value: null, label: t('admin.content.state.all') }, ...CONTENT_STATES.map((state) => ({ value: state, label: t(state === 'active' ? 'admin.content.state.active' : 'admin.content.archivedBadge') }))]
  const setFilter = (id: string, value: string | null) => {
    const { [id]: _dropped, ...rest } = query.filters
    onQueryChange({ filters: value === null ? rest : { ...rest, [id]: value } })
  }
  const sorted = query.sort.key !== SOURCES_TABLE.defaultSort.key || query.sort.dir !== SOURCES_TABLE.defaultSort.dir
  const sortColumns = columns.flatMap((column) => (column.sortKey === undefined ? [] : [{ key: column.sortKey, label: column.header }]))
  const metaOf = (source: ContentSource) => [source.author, t(`admin.content.licenses.${source.license}`)].filter((part) => part !== null).join(' · ')
  return (
    <ContentPage
      page="sources"
      density="compact"
      action={
        <Button onClick={onAdd}>
          <PlusIcon data-icon="inline-start" aria-hidden="true" />
          {t('admin.content.sources.add')}
        </Button>
      }
    >
      <DataTableToolbar
        search={<DataTableSearch value={query.search} label={t('admin.content.sources.search')} onSearch={(search) => onQueryChange({ search })} />}
        activeCount={Object.keys(query.filters).length + (sorted ? 1 : 0)}
        onClear={query.search !== '' || Object.keys(query.filters).length > 0 ? onClear : undefined}
      >
        <DataTableFilter label={t('admin.content.sources.license')} value={query.filters.license ?? null} items={licenseItems} onChange={(value) => setFilter('license', value)} />
        <DataTableFilter label={t('admin.content.state.heading')} value={query.filters.state ?? null} items={stateItems} onChange={(value) => setFilter('state', value)} />
        <DataTableSort columns={sortColumns} sort={query.sort} onSortChange={(sort) => onQueryChange({ sort })} />
      </DataTableToolbar>
      <DataTable
        label={t('admin.content.sources.title')}
        density="compact"
        columns={columns}
        rows={rows}
        rowKey={(source) => source.id}
        phoneRow={(source) => (
          <div className="flex min-w-0 items-center gap-3 py-2 pr-2 pl-4">
            <div className="flex min-w-0 flex-1 flex-col gap-1 py-1.5">
              <span data-free-name="" className="text-pretty type-item text-foreground">{source.name}</span>
              <span className="text-pretty type-meta text-muted-foreground">{metaOf(source)}</span>
              {source.archived ? (
                <span className="flex">
                  <ArchivedBadge archived />
                </span>
              ) : null}
            </div>
            {menu(source)}
          </div>
        )}
        status={status}
        refreshing={refreshing}
        sort={query.sort}
        onSort={(key) => onQueryChange({ sort: { key, dir: query.sort.key === key && query.sort.dir === 'asc' ? 'desc' : 'asc' } })}
        emptyLabel={t('admin.content.sources.empty')}
        errorLabel={t('admin.content.loadFailed')}
        onRetry={onRetry}
      />
      {status === 'ready' && total > 0 ? (
        <DataTablePager page={query.page} size={query.size} total={total} noun={t('admin.content.sources.noun')} onPageChange={(page) => onQueryChange({ page })} onSizeChange={(size) => onQueryChange({ size })} />
      ) : null}
      {dialog}
    </ContentPage>
  )
}

export function SourceRowView({ source, onClose }: { source: ContentSource; onClose: () => void }) {
  return (
    <DataTableRowView open onOpenChange={(open) => !open && onClose()} title={source.name}>
      <SourceFacts source={source} />
    </DataTableRowView>
  )
}
