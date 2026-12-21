import { ChevronRightIcon, PlusIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { useIntl } from 'react-intl'

import { Button } from '@/components/ui/button'
import { useT } from '@/shared/hooks/use-t'
import type { TableState } from '@/shared/lib/table-state'
import { adminPageVariants, AppLink, DataTable, DataTableFilter, DataTablePager, DataTableSearch, DataTableToolbar, type DataTableColumn, type DataTableStatus } from '@/shared/ui'

import type { EditorStoryRow } from '../data/story-editor-rpc'
import { STORY_STATUSES } from '../domain/story-table'

import { StoryBulkBar, StoryRowMenu, type StoryRowAction } from './admin-stories-actions'
import { StoryStatusBadge } from './story-status-badge'

export interface AdminStoriesViewProps {
  status: DataTableStatus
  rows: readonly EditorStoryRow[]
  total: number
  refreshing: boolean
  query: TableState
  onQueryChange: (change: Partial<TableState>) => void
  onClear: () => void
  onRetry: () => void
  onCreate: () => void
  onAction: (action: StoryRowAction) => void
  selected: ReadonlySet<string>
  onSelectedChange: (selected: ReadonlySet<string>) => void
  dialog: ReactNode
}

export function AdminStoriesView({ status, rows, total, refreshing, query, onQueryChange, onClear, onRetry, onCreate, onAction, selected, onSelectedChange, dialog }: AdminStoriesViewProps) {
  const t = useT()
  const { formatDate, formatNumber } = useIntl()
  const date = (iso: string) => formatDate(iso, { day: 'numeric', month: 'numeric', year: 'numeric' })
  const chapters = (story: EditorStoryRow) => t('admin.stories.chapterCount', { published: formatNumber(story.publishedChapterCount), total: formatNumber(story.chapterCount) })
  const columns: DataTableColumn<EditorStoryRow>[] = [
    {
      id: 'title',
      header: t('admin.stories.field.title'),
      cell: (story) => (
        <AppLink to="/admin/stories/$storyId" params={{ storyId: story.id }} data-free-name="" className="block w-fit min-w-32 rounded-md text-balance whitespace-normal type-item text-foreground underline-offset-4 hover:underline">
          {story.title}
        </AppLink>
      ),
    },
    { id: 'learnable', header: t('admin.stories.field.learnable'), minWidth: 'xl', cell: (story) => (story.isLearnable ? <span className="text-muted-foreground">{t('admin.stories.learnable')}</span> : null) },
    { id: 'status', header: t('admin.stories.statusHeading'), cell: (story) => <StoryStatusBadge status={story.status} /> },
    { id: 'chapters', header: t('admin.stories.chaptersHeading'), cell: (story) => <span className="whitespace-nowrap">{chapters(story)}</span> },
    { id: 'updated', header: t('admin.stories.updatedHeading'), sortKey: 'updated', cell: (story) => date(story.updatedAt) },
    { id: 'menu', header: t('common.table.actions'), align: 'end', cell: (story) => <StoryRowMenu story={story} onAction={onAction} /> },
  ]
  const statusItems = [{ value: null, label: t('admin.stories.status.all') }, ...STORY_STATUSES.map((value) => ({ value, label: t(`admin.stories.status.${value}`) }))]
  return (
    <div className={adminPageVariants()}>
      <header data-part="ph" className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-balance type-title text-foreground max-md:sr-only">{t('admin.stories.title')}</h1>
          <p className="text-pretty type-meta text-muted-foreground">{t('admin.stories.subtitle')}</p>
        </div>
        <Button onClick={onCreate}>
          <PlusIcon data-icon="inline-start" aria-hidden="true" />
          {t('admin.stories.new')}
        </Button>
      </header>
      <DataTableToolbar
        search={<DataTableSearch value={query.search} label={t('admin.stories.search')} onSearch={(search) => onQueryChange({ search })} />}
        activeCount={Object.keys(query.filters).length}
        onClear={query.search !== '' || Object.keys(query.filters).length > 0 ? onClear : undefined}
      >
        <DataTableFilter label={t('admin.stories.statusHeading')} value={query.filters.status ?? null} items={statusItems} onChange={(value) => onQueryChange({ filters: value === null ? {} : { status: value } })} />
      </DataTableToolbar>
      {status === 'ready' ? <StoryBulkBar ticked={rows.filter((story) => selected.has(story.id))} onClear={() => onSelectedChange(new Set())} onAction={onAction} /> : null}
      <DataTable
        label={t('admin.stories.title')}
        columns={columns}
        rows={rows}
        rowKey={(story) => story.id}
        selection={{ selected, onSelectedChange, rowLabel: (story) => story.title }}
        phoneRow={(story) => (
          <AppLink to="/admin/stories/$storyId" params={{ storyId: story.id }} className="flex min-w-0 items-center gap-3 px-4 py-3.5">
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span data-free-name="" className="text-pretty type-item text-foreground">{story.title}</span>
              <span className="flex flex-wrap gap-x-3 type-meta text-muted-foreground">
                <span className="whitespace-nowrap">{chapters(story)}</span>
                <span className="whitespace-nowrap">{date(story.updatedAt)}</span>
              </span>
              <span className="flex">
                <StoryStatusBadge status={story.status} />
              </span>
            </span>
            <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0 text-link" />
          </AppLink>
        )}
        status={status}
        refreshing={refreshing}
        sort={query.sort}
        onSort={(key) => onQueryChange({ sort: { key, dir: query.sort.key === key && query.sort.dir === 'asc' ? 'desc' : 'asc' } })}
        emptyLabel={t('admin.stories.empty')}
        errorLabel={t('admin.stories.loadFailed')}
        onRetry={onRetry}
      />
      {status === 'ready' && total > 0 ? (
        <DataTablePager page={query.page} size={query.size} total={total} noun={t('admin.stories.noun')} onPageChange={(page) => onQueryChange({ page })} onSizeChange={(size) => onQueryChange({ size })} />
      ) : null}
      {dialog}
    </div>
  )
}
