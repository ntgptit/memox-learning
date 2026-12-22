import { LayoutGridIcon, ListIcon, RotateCcwIcon, UploadIcon, WifiOffIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useIntl } from 'react-intl'

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { ContentPage } from '@/features/content'
import { useT } from '@/shared/hooks/use-t'
import { formatBytes } from '@/shared/lib/format-bytes'
import type { TableState } from '@/shared/lib/table-state'
import { ActionGroup, DataTable, DataTableFilter, DataTablePager, DataTableRowMenu, DataTableSearch, DataTableSort, DataTableToolbar, SectionSurface, type DataTableColumn, type DataTableStatus } from '@/shared/ui'

import type { MediaAsset } from '../data/media-admin'
import { encodeEntityFilter, MEDIA_MODULE_FILTERS, MEDIA_USAGE_FILTERS, type MediaContextEntity } from '../domain/media-context'
import { MEDIA_KINDS, MEDIA_STATES, MEDIA_TABLE } from '../domain/media-table'

import { MediaGridView } from './media-grid-view'
import { MediaInlineAudio } from './media-inline-audio'

export interface MediaViewProps {
  status: DataTableStatus
  rows: readonly MediaAsset[]
  total: number
  refreshing: boolean
  query: TableState
  onQueryChange: (change: Partial<TableState>) => void
  onClear: () => void
  onRetry: () => void
  canUpload: boolean
  rulesProblem: 'none' | 'error' | 'offline'
  onRetryRules: () => void
  entities: readonly MediaContextEntity[]
  entitiesProblem: 'none' | 'error' | 'offline'
  onRetryEntities: () => void
  selectedIds: ReadonlySet<string>
  onSelectedChange: (next: ReadonlySet<string>) => void
  onClearSelection: () => void
  onBatchPublish: () => void
  onUpload: () => void
  onView: (asset: MediaAsset) => void
  onReclassify: (asset: MediaAsset) => void
  onPublish: (asset: MediaAsset) => void
  onDelete: (asset: MediaAsset) => void
  resolveUrl: (id: string, options?: { force?: boolean }) => Promise<string>
  dialog: ReactNode
}

export function MediaStatusBadge({ published }: { published: boolean }) {
  const t = useT()
  return <Badge variant={published ? 'success' : 'secondary'}>{t(published ? 'admin.media.statusPublished' : 'admin.media.statusDraft')}</Badge>
}

function MediaUsageBadge({ asset }: { asset: MediaAsset }) {
  const t = useT()
  if (asset.publishedUsageCount > 0) return <Badge variant="accent">{t('admin.media.usageInUse', { count: asset.usageCount })}</Badge>
  if (asset.usageCount > 0) return <Badge variant="secondary">{t('admin.media.usageInDraft', { count: asset.usageCount })}</Badge>
  return <span className="type-meta text-muted-foreground">{t('admin.media.usageUnused')}</span>
}

function MediaProblemAlert({ problem, tableOffline, title, onRetry }: { problem: 'none' | 'error' | 'offline'; tableOffline: boolean; title: string; onRetry: () => void }) {
  const t = useT()
  if (problem === 'none' || (problem === 'offline' && tableOffline)) return null
  return (
    <Alert variant={problem === 'offline' ? 'default' : 'destructive'}>
      {problem === 'offline' ? <WifiOffIcon aria-hidden="true" /> : null}
      <AlertTitle>{title}</AlertTitle>
      {problem === 'offline' ? <AlertDescription>{t('common.table.offline')}</AlertDescription> : null}
      <AlertAction>
        <Button variant="outline" size="sm" onClick={onRetry}>
          <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
          {t('common.retry')}
        </Button>
      </AlertAction>
    </Alert>
  )
}

function MediaRowMenu({ asset, onView, onReclassify, onPublish, onDelete }: { asset: MediaAsset; onView: (asset: MediaAsset) => void; onReclassify: (asset: MediaAsset) => void; onPublish: (asset: MediaAsset) => void; onDelete: (asset: MediaAsset) => void }) {
  const t = useT()
  return (
    <DataTableRowMenu label={t('admin.content.actionsOf', { name: asset.originalName })}>
      <DropdownMenuItem onClick={() => onView(asset)}>{t('common.table.view')}</DropdownMenuItem>
      <DropdownMenuItem onClick={() => onReclassify(asset)}>{t('admin.media.reclassify.action')}</DropdownMenuItem>
      <DropdownMenuItem onClick={() => onPublish(asset)}>{t(asset.published ? 'admin.media.unpublish' : 'admin.media.publish')}</DropdownMenuItem>
      <DropdownMenuItem variant="destructive" disabled={asset.published} onClick={() => onDelete(asset)}>
        {asset.published ? t('admin.media.deleteBlocked') : t('admin.media.delete')}
      </DropdownMenuItem>
    </DataTableRowMenu>
  )
}

export function MediaView({
  status,
  rows,
  total,
  refreshing,
  query,
  onQueryChange,
  onClear,
  onRetry,
  canUpload,
  rulesProblem,
  onRetryRules,
  entities,
  entitiesProblem,
  onRetryEntities,
  selectedIds,
  onSelectedChange,
  onClearSelection,
  onBatchPublish,
  onUpload,
  onView,
  onReclassify,
  onPublish,
  onDelete,
  resolveUrl,
  dialog,
}: MediaViewProps) {
  const t = useT()
  const { formatDate } = useIntl()
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table')
  const [activeAudioId, setActiveAudioId] = useState<string | null>(null)
  const date = (iso: string) => formatDate(iso, { day: 'numeric', month: 'numeric', year: 'numeric' })
  const menu = (asset: MediaAsset) => <MediaRowMenu asset={asset} onView={onView} onReclassify={onReclassify} onPublish={onPublish} onDelete={onDelete} />
  const moduleOf = (asset: MediaAsset) => (asset.module === null ? t('admin.media.modules.unclassified') : t(`admin.media.modules.${asset.module}`))
  const columns: DataTableColumn<MediaAsset>[] = [
    {
      id: 'name',
      header: t('admin.content.name'),
      sortKey: 'name',
      cell: (asset) => (
        <div className="flex min-w-0 items-center gap-2">
          {asset.kind === 'audio' ? (
            <MediaInlineAudio
              assetId={asset.id}
              name={asset.originalName}
              activeId={activeAudioId}
              onActivate={setActiveAudioId}
              resolveUrl={resolveUrl}
            />
          ) : null}
          <div className="flex min-w-0 flex-col">
            <span data-free-name="" className="block max-w-56 min-w-32 truncate whitespace-nowrap type-label text-foreground">{asset.originalName}</span>
            <span className="type-meta text-muted-foreground">{t(`admin.media.kinds.${asset.kind}`)}</span>
          </div>
        </div>
      ),
    },
    {
      id: 'module',
      header: t('admin.media.moduleHeading'),
      cell: (asset) => (
        <div className="flex min-w-0 flex-col">
          <span className="type-meta text-foreground">{moduleOf(asset)}</span>
          {asset.contextEntityLabel !== null ? <span className="max-w-40 truncate type-meta text-muted-foreground">{asset.contextEntityLabel}</span> : null}
        </div>
      ),
    },
    { id: 'usage', header: t('admin.media.usageHeading'), cell: (asset) => <MediaUsageBadge asset={asset} /> },
    { id: 'size', header: t('admin.media.sizeHeading'), sortKey: 'size', align: 'end', cell: (asset) => formatBytes(asset.sizeBytes) },
    { id: 'state', header: t('admin.content.state.heading'), cell: (asset) => <MediaStatusBadge published={asset.published} /> },
    { id: 'created', header: t('admin.users.createdAt'), sortKey: 'created', minWidth: 'xl', cell: (asset) => date(asset.createdAt) },
    { id: 'actions', header: t('common.table.actions'), align: 'end', cell: menu },
  ]
  const activeModule = query.filters.module ?? null
  const moduleItems = [{ value: null, label: t('admin.media.allModules') }, ...MEDIA_MODULE_FILTERS.map((item) => ({ value: item, label: t(`admin.media.modules.${item}`) }))]
  const filteredEntities = activeModule === null || activeModule === 'unclassified' || activeModule === 'shared' ? entities : entities.filter((item) => item.module === activeModule)
  const entityItems = [
    { value: null, label: t('admin.media.allEntities') },
    ...filteredEntities.map((item) => ({ value: encodeEntityFilter(item.entityType, item.entityId), label: item.label })),
  ]
  const usageItems = [{ value: null, label: t('admin.media.allUsages') }, ...MEDIA_USAGE_FILTERS.map((item) => ({ value: item, label: t(`admin.media.usageFilters.${item}`) }))]
  const kindItems = [{ value: null, label: t('admin.media.allKinds') }, ...MEDIA_KINDS.map((kind) => ({ value: kind, label: t(`admin.media.kinds.${kind}`) }))]
  const stateItems = [{ value: null, label: t('admin.content.state.all') }, ...MEDIA_STATES.map((state) => ({ value: state, label: t(state === 'published' ? 'admin.media.statusPublished' : 'admin.media.statusDraft') }))]
  const setFilter = (id: string, value: string | null) => {
    const next = { ...query.filters }
    if (value === null) delete next[id]
    else next[id] = value
    if (id === 'module') delete next.entity
    onQueryChange({ filters: next })
  }
  const sorted = query.sort.key !== MEDIA_TABLE.defaultSort.key || query.sort.dir !== MEDIA_TABLE.defaultSort.dir
  const sortColumns = columns.flatMap((column) => (column.sortKey === undefined ? [] : [{ key: column.sortKey, label: column.header }]))
  return (
    <ContentPage
      page="media"
      measure="wide"
      density="compact"
      action={
        <div className="flex flex-wrap items-center gap-2">
          <ToggleGroup
            variant="outline"
            size="sm"
            spacing={0}
            aria-label={t('admin.media.viewModeLabel')}
            value={[viewMode]}
            onValueChange={(next: string[]) => {
              const picked = next.at(-1)
              if (picked === 'table' || picked === 'grid') {
                setActiveAudioId(null)
                setViewMode(picked)
              }
            }}
          >
            <ToggleGroupItem value="table">
              <ListIcon data-icon="inline-start" aria-hidden="true" />
              {t('admin.media.viewTable')}
            </ToggleGroupItem>
            <ToggleGroupItem value="grid">
              <LayoutGridIcon data-icon="inline-start" aria-hidden="true" />
              {t('admin.media.viewGrid')}
            </ToggleGroupItem>
          </ToggleGroup>
          <Button onClick={onUpload} disabled={!canUpload}>
            <UploadIcon data-icon="inline-start" aria-hidden="true" />
            {t('admin.media.upload.open')}
          </Button>
        </div>
      }
    >
      <MediaProblemAlert problem={rulesProblem} tableOffline={status === 'offline'} title={t('admin.media.rulesFailed')} onRetry={onRetryRules} />
      <MediaProblemAlert problem={entitiesProblem} tableOffline={status === 'offline'} title={t('admin.media.entitiesFailed')} onRetry={onRetryEntities} />
      {selectedIds.size > 0 ? (
        <SectionSurface density="compact" radius="lg" className="sticky top-14 flex flex-wrap items-center justify-between gap-3 px-4 py-2.5">
          <span className="type-label text-foreground">{t('admin.media.selectedCount', { count: selectedIds.size })}</span>
          <ActionGroup className="w-fit">
            <Button variant="outline" size="sm" onClick={onBatchPublish}>
              {t('admin.media.publishSelected')}
            </Button>
            <Button variant="ghost" size="sm" onClick={onClearSelection}>
              {t('admin.media.clearSelection')}
            </Button>
          </ActionGroup>
        </SectionSurface>
      ) : null}
      <DataTableToolbar
        search={<DataTableSearch value={query.search} label={t('admin.media.search')} onSearch={(search) => onQueryChange({ search })} />}
        activeCount={Object.keys(query.filters).length + (sorted ? 1 : 0)}
        onClear={query.search !== '' || Object.keys(query.filters).length > 0 ? onClear : undefined}
      >
        <DataTableFilter label={t('admin.media.moduleHeading')} value={activeModule} items={moduleItems} onChange={(value) => setFilter('module', value)} />
        {filteredEntities.length > 0 ? (
          <DataTableFilter label={t('admin.media.entityHeading')} value={query.filters.entity ?? null} items={entityItems} onChange={(value) => setFilter('entity', value)} />
        ) : null}
        <DataTableFilter label={t('admin.media.usageHeading')} value={query.filters.usage ?? null} items={usageItems} onChange={(value) => setFilter('usage', value)} />
        <DataTableFilter label={t('admin.media.kindHeading')} value={query.filters.kind ?? null} items={kindItems} onChange={(value) => setFilter('kind', value)} />
        <DataTableFilter label={t('admin.content.state.heading')} value={query.filters.state ?? null} items={stateItems} onChange={(value) => setFilter('state', value)} />
        <DataTableSort columns={sortColumns} sort={query.sort} onSortChange={(sort) => onQueryChange({ sort })} />
      </DataTableToolbar>
      {viewMode === 'grid' ? (
        <MediaGridView
          status={status}
          rows={rows}
          refreshing={refreshing}
          selectedIds={selectedIds}
          onSelectedChange={onSelectedChange}
          activeAudioId={activeAudioId}
          onActivateAudio={setActiveAudioId}
          resolveUrl={resolveUrl}
          renderStatus={(asset) => <MediaStatusBadge published={asset.published} />}
          renderUsage={(asset) => <MediaUsageBadge asset={asset} />}
          renderMenu={menu}
          moduleLabel={moduleOf}
          emptyLabel={t('admin.media.empty')}
          errorLabel={t('admin.content.loadFailed')}
          onRetry={onRetry}
        />
      ) : (
        <DataTable
          label={t('admin.media.title')}
          density="compact"
          columns={columns}
          rows={rows}
          rowKey={(asset) => asset.id}
          selection={{
            selected: selectedIds,
            onSelectedChange,
            rowLabel: (asset) => asset.originalName,
            canSelect: (asset) => !asset.published,
          }}
          phoneRow={(asset, sort) => (
            <div className="flex min-w-0 items-center gap-2 py-2 pr-2">
              {asset.kind === 'audio' ? (
                <MediaInlineAudio
                  assetId={asset.id}
                  name={asset.originalName}
                  activeId={activeAudioId}
                  onActivate={setActiveAudioId}
                  resolveUrl={resolveUrl}
                />
              ) : null}
              <div className="flex min-w-0 flex-1 flex-col gap-1 py-1.5">
                <span data-free-name="" className="truncate whitespace-nowrap type-item text-foreground">{asset.originalName}</span>
                <span className="truncate whitespace-nowrap type-meta text-muted-foreground">
                  {[moduleOf(asset), ...(asset.contextEntityLabel === null ? [] : [asset.contextEntityLabel])].join(' · ')}
                </span>
                <span className="truncate whitespace-nowrap type-meta text-muted-foreground">
                  {[t(`admin.media.kinds.${asset.kind}`), formatBytes(asset.sizeBytes), ...(sort?.key === 'created' ? [date(asset.createdAt)] : [])].join(' · ')}
                </span>
                <span className="flex flex-wrap items-center gap-2">
                  <MediaStatusBadge published={asset.published} />
                  <MediaUsageBadge asset={asset} />
                </span>
              </div>
              {menu(asset)}
            </div>
          )}
          status={status}
          refreshing={refreshing}
          sort={query.sort}
          onSort={(key) => onQueryChange({ sort: { key, dir: query.sort.key === key && query.sort.dir === 'asc' ? 'desc' : 'asc' } })}
          emptyLabel={t('admin.media.empty')}
          errorLabel={t('admin.content.loadFailed')}
          onRetry={onRetry}
        />
      )}
      {status === 'ready' && total > 0 ? (
        <DataTablePager page={query.page} size={query.size} total={total} noun={t('admin.media.noun')} onPageChange={(page) => onQueryChange({ page })} onSizeChange={(size) => onQueryChange({ size })} />
      ) : null}
      {dialog}
    </ContentPage>
  )
}
