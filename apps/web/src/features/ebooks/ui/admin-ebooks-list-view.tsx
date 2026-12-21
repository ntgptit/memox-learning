import { BookOpenIcon, HeadphonesIcon, PencilIcon, PlusIcon } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { useIntl } from 'react-intl'

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useT } from '@/shared/hooks/use-t'
import { languageDisplayName } from '@/shared/lib/language-name'
import { parseTableState, withTableChange, type TableState } from '@/shared/lib/table-state'
import {
  ActionGroup,
  adminPageVariants,
  AppLink,
  DataTable,
  DataTableFilter,
  DataTablePager,
  DataTableSearch,
  DataTableSort,
  DataTableToolbar,
  type DataTableColumn,
} from '@/shared/ui'

import {
  ADMIN_EBOOK_STATUSES,
  adminEbookPage,
  adminEbookRows,
  adminEbookStatusCounts,
  adminEbookTableSpec,
  type AdminEbookTableRow,
} from '../domain/admin-ebook-table'
import type {
  AdminEbookRow,
  AdminEbooksCatalogueData,
  AdminEbookSeriesRow,
  AdminEbookStatus,
} from '../domain/ebook-admin-models'

export interface AdminEbooksListViewProps {
  status: 'loading' | 'ready' | 'error'
  data: AdminEbooksCatalogueData | null
  onRetry: () => void
  onNewSeries: () => void
  onEditSeries: (series: AdminEbookSeriesRow) => void
  onNewBook: () => void
  onEditBook: (book: AdminEbookRow) => void
  dialog: ReactNode
}

function statusVariant(status: AdminEbookStatus): 'secondary' | 'outline' | 'accent' {
  if (status === 'published') return 'accent'
  if (status === 'archived') return 'outline'
  return 'secondary'
}

export function AdminEbooksListView({
  status,
  data,
  onRetry,
  onNewSeries,
  onEditSeries,
  onNewBook,
  onEditBook,
  dialog,
}: AdminEbooksListViewProps) {
  const t = useT()
  const { locale } = useIntl()
  const seriesIds = useMemo(() => (data?.series ?? []).map((item) => item.id), [data?.series])
  const spec = useMemo(() => adminEbookTableSpec(seriesIds), [seriesIds])
  const [tableState, setTableState] = useState<TableState>(() => parseTableState({}, adminEbookTableSpec()))

  const rows = useMemo(() => (data === null ? [] : adminEbookRows(data.books, data.series)), [data])
  const counts = useMemo(() => adminEbookStatusCounts(rows), [rows])
  const page = useMemo(() => adminEbookPage(rows, tableState), [rows, tableState])

  if (status === 'loading') {
    return (
      <div className={adminPageVariants({ measure: 'wide', density: 'compact' })}>
        <Skeleton className="h-20" />
        <Skeleton className="h-64" />
      </div>
    )
  }

  if (status === 'error' || data === null) {
    return (
      <div className={adminPageVariants({ measure: 'wide', density: 'compact' })}>
        <Alert variant="destructive">
          <AlertTitle>{t('ebooks.admin.title')}</AlertTitle>
          <AlertDescription>{t('ebooks.admin.loadError')}</AlertDescription>
          <AlertAction>
            <Button size="sm" variant="outline" onClick={onRetry}>
              {t('ebooks.shelf.retry')}
            </Button>
          </AlertAction>
        </Alert>
      </div>
    )
  }

  const langLabel = (id: number) => {
    const found = data.languages.find((lang) => lang.id === id)
    return found === undefined ? String(id) : languageDisplayName(found.code, locale, found.name)
  }
  const isEmpty = data.series.length === 0 && data.books.length === 0
  const activeStatus = tableState.filters.status ?? null
  const activeSeries = tableState.filters.series ?? null
  const activeCount = (activeStatus !== null ? 1 : 0) + (activeSeries !== null ? 1 : 0)
  const hasFilters = activeCount > 0 || tableState.search !== ''

  const setFilter = (key: 'status' | 'series', value: string | null) => {
    const nextFilters = { ...tableState.filters }
    if (value === null) delete nextFilters[key]
    else nextFilters[key] = value
    setTableState(withTableChange(tableState, { filters: nextFilters }))
  }

  const toggleSort = (key: string) => {
    const dir = tableState.sort.key === key && tableState.sort.dir === 'asc' ? 'desc' : 'asc'
    setTableState(withTableChange(tableState, { sort: { key, dir } }))
  }

  const clearAll = () => setTableState(parseTableState({}, spec))

  const seriesItems = [
    { value: null, label: t('ebooks.admin.allSeries') },
    ...data.series.map((item) => ({ value: item.id, label: item.title })),
  ]
  const sortColumns = [
    { key: 'updated', label: t('ebooks.admin.col.updated') },
    { key: 'title', label: t('ebooks.admin.col.book') },
    { key: 'series', label: t('ebooks.admin.col.series') },
    { key: 'level', label: t('ebooks.admin.col.level') },
    { key: 'status', label: t('ebooks.admin.col.status') },
  ]

  const columns: DataTableColumn<AdminEbookTableRow>[] = [
    {
      id: 'book',
      header: t('ebooks.admin.col.book'),
      sortKey: 'title',
      cell: ({ book }) => (
        <div className="flex min-w-0 flex-col">
          <AppLink to="/admin/ebooks/$ebookId" params={{ ebookId: book.id }} data-free-name="" className="truncate type-label text-foreground underline-offset-4 hover:underline">
            {book.title}
          </AppLink>
          <span className="truncate type-meta text-muted-foreground">{book.level || book.slug}</span>
        </div>
      ),
    },
    {
      id: 'series',
      header: t('ebooks.admin.col.series'),
      sortKey: 'series',
      cell: ({ series }) => <span className="type-meta text-foreground">{series?.title ?? '—'}</span>,
    },
    {
      id: 'template',
      header: t('ebooks.admin.col.template'),
      minWidth: 'xl',
      cell: ({ book }) => <span className="type-meta text-muted-foreground">{book.templateKey}</span>,
    },
    {
      id: 'access',
      header: t('ebooks.admin.col.access'),
      minWidth: 'xl',
      cell: ({ book }) => <span className="type-meta text-muted-foreground">{t(`ebooks.admin.access.${book.accessMode}`)}</span>,
    },
    {
      id: 'status',
      header: t('ebooks.admin.col.status'),
      sortKey: 'status',
      cell: ({ book }) => <Badge variant={statusVariant(book.status)}>{t(`ebooks.admin.status.${book.status}`)}</Badge>,
    },
    {
      id: 'actions',
      header: t('ebooks.admin.col.actions'),
      align: 'end',
      cell: ({ book }) => (
        <ActionGroup className="justify-end">
          <Button type="button" size="sm" variant="outline" onClick={() => onEditBook(book)}>
            {t('ebooks.admin.edit')}
          </Button>
          <AppLink to="/admin/ebooks/$ebookId/audio" params={{ ebookId: book.id }} className={buttonVariants({ variant: 'outline', size: 'sm' })}>
            <HeadphonesIcon data-icon="inline-start" aria-hidden="true" />
            {t('ebooks.admin.openAudio')}
          </AppLink>
        </ActionGroup>
      ),
    },
  ]

  return (
    <div className={adminPageVariants({ measure: 'wide', density: 'compact' })}>
      <header data-part="ph" className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-balance type-title text-foreground max-md:sr-only">{t('ebooks.admin.title')}</h1>
          <p className="text-pretty type-meta text-muted-foreground">{t('ebooks.admin.subtitle')}</p>
        </div>
        <ActionGroup>
          <Button type="button" variant="outline" onClick={onNewSeries}>
            <PlusIcon data-icon="inline-start" aria-hidden="true" />
            {t('ebooks.admin.newSeries')}
          </Button>
          <Button type="button" disabled={data.series.length === 0} onClick={onNewBook}>
            <PlusIcon data-icon="inline-start" aria-hidden="true" />
            {t('ebooks.admin.newBook')}
          </Button>
        </ActionGroup>
      </header>

      {isEmpty ? (
        <div className="pt-2">
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <BookOpenIcon aria-hidden="true" />
              </EmptyMedia>
              <EmptyTitle>{t('ebooks.admin.emptyTitle')}</EmptyTitle>
              <EmptyDescription>{t('ebooks.admin.emptyBody')}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button type="button" variant="outline" onClick={onNewSeries}>
                <PlusIcon data-icon="inline-start" aria-hidden="true" />
                {t('ebooks.admin.newSeries')}
              </Button>
            </EmptyContent>
          </Empty>
        </div>
      ) : (
        <>
          <section aria-labelledby="admin-ebooks-series" className="flex flex-col gap-2">
            <h2 id="admin-ebooks-series" className="type-heading text-foreground">
              {t('ebooks.admin.seriesSection')}
            </h2>
            <ul className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3">
              {data.series.map((series) => (
                <li key={series.id} className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface-raised px-3.5 py-2.5">
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <span data-free-name="" className="truncate type-label text-foreground">{series.title}</span>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={statusVariant(series.status)}>{t(`ebooks.admin.status.${series.status}`)}</Badge>
                      <span className="type-meta text-muted-foreground">{langLabel(series.languageId)}</span>
                    </div>
                  </div>
                  <Button type="button" size="sm" variant="outline" onClick={() => onEditSeries(series)}>
                    <PencilIcon data-icon="inline-start" aria-hidden="true" />
                    {t('ebooks.admin.edit')}
                  </Button>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="admin-ebooks-books" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="admin-ebooks-books" className="type-heading text-foreground">
                {t('ebooks.admin.booksSection')}
              </h2>
              <ToggleGroup
                variant="outline"
                size="sm"
                aria-label={t('ebooks.admin.statusFilterLabel')}
                value={[activeStatus ?? 'all']}
                onValueChange={(next: string[]) => {
                  const picked = next.at(-1)
                  if (picked === undefined || picked === 'all') setFilter('status', null)
                  else setFilter('status', picked)
                }}
                className="flex-wrap"
              >
                <ToggleGroupItem value="all">{t('ebooks.admin.allStatuses', { count: counts.all })}</ToggleGroupItem>
                {ADMIN_EBOOK_STATUSES.map((code) => (
                  <ToggleGroupItem key={code} value={code}>
                    {t('ebooks.admin.statusCount', { label: t(`ebooks.admin.status.${code}`), count: counts[code] })}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>

            <DataTableToolbar
              search={
                <DataTableSearch
                  value={tableState.search}
                  label={t('ebooks.admin.searchLabel')}
                  onSearch={(search) => setTableState(withTableChange(tableState, { search }))}
                />
              }
              activeCount={activeCount}
              onClear={hasFilters ? clearAll : undefined}
            >
              <DataTableFilter label={t('ebooks.admin.seriesFilterLabel')} value={activeSeries} items={seriesItems} onChange={(value) => setFilter('series', value)} />
              <DataTableSort columns={sortColumns} sort={tableState.sort} onSortChange={(sort) => setTableState(withTableChange(tableState, { sort }))} />
            </DataTableToolbar>

            <DataTable
              label={t('ebooks.admin.booksSection')}
              density="compact"
              columns={columns}
              rows={page.rows}
              rowKey={(row) => row.book.id}
              sort={tableState.sort}
              onSort={toggleSort}
              status="ready"
              emptyLabel={hasFilters ? t('ebooks.admin.emptyFiltered') : t('ebooks.admin.emptyBooks')}
              errorLabel={t('ebooks.admin.loadError')}
              onRetry={onRetry}
              phoneRow={({ book, series }) => (
                <div className="flex flex-col gap-6 p-4">
                  <div className="flex flex-col gap-1">
                    <span data-free-name="" className="type-item text-foreground">{book.title}</span>
                    <p className="type-meta text-muted-foreground">{[series?.title, book.level].filter(Boolean).join(' · ')}</p>
                    <p className="truncate type-meta text-muted-foreground">{book.templateKey}</p>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Badge variant={statusVariant(book.status)}>{t(`ebooks.admin.status.${book.status}`)}</Badge>
                    </div>
                  </div>
                  <ActionGroup>
                    <AppLink to="/admin/ebooks/$ebookId" params={{ ebookId: book.id }} className={buttonVariants({ variant: 'outline', size: 'sm' })}>
                      {t('ebooks.admin.openBook')}
                    </AppLink>
                    <AppLink to="/admin/ebooks/$ebookId/audio" params={{ ebookId: book.id }} className={buttonVariants({ variant: 'outline', size: 'sm' })}>
                      <HeadphonesIcon data-icon="inline-start" aria-hidden="true" />
                      {t('ebooks.admin.openAudio')}
                    </AppLink>
                  </ActionGroup>
                </div>
              )}
            />

            {page.total > 0 ? (
              <DataTablePager
                page={tableState.page}
                size={tableState.size}
                total={page.total}
                noun={t('ebooks.admin.bookNoun')}
                onPageChange={(nextPage) => setTableState(withTableChange(tableState, { page: nextPage }))}
                onSizeChange={(size) => setTableState(withTableChange(tableState, { size }))}
              />
            ) : null}
          </section>
        </>
      )}

      {dialog}
    </div>
  )
}
