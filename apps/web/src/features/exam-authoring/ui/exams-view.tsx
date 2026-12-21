import { ChevronRightIcon, EllipsisIcon, PlayIcon, PlusIcon, RotateCcwIcon, Trash2Icon } from 'lucide-react'
import type { ReactNode } from 'react'
import { useIntl } from 'react-intl'

import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type { MessageId } from '@/l10n/messages'
import { useT } from '@/shared/hooks/use-t'
import type { TableState } from '@/shared/lib/table-state'
import { adminPageVariants, ActionGroup, AppLink, DataTable, type DataTableColumn, DataTableFilter, DataTablePager, DataTableSearch, DataTableSort, type DataTableStatus, DataTableToolbar } from '@/shared/ui'

import type { ExamSummary } from '../data/exam-builder-admin'
import { EXAM_KINDS, EXAM_STATES, EXAMS_TABLE, whyNotDeletable } from '../domain/exam-table'

export interface ExamsViewProps {
  status: DataTableStatus
  rows: readonly ExamSummary[]
  total: number
  refreshing: boolean
  query: TableState
  onQueryChange: (change: Partial<TableState>) => void
  onClear: () => void
  onRetry: () => void
  onCreate: () => void
  onView: (exam: ExamSummary) => void
  trash: {
    selected: ReadonlySet<string>
    onSelectedChange: (selected: ReadonlySet<string>) => void
    onDelete: (exams: readonly ExamSummary[]) => void
    onRestore: (exams: readonly ExamSummary[]) => void
  } | null
  dialogs: ReactNode
}

const STATE_LABEL: Readonly<Record<(typeof EXAM_STATES)[number], MessageId>> = {
  draft: 'admin.exams.exam.draft',
  live: 'admin.exams.state.live',
  deleted: 'admin.exams.state.deleted',
}
const KIND_LABEL = { test: 'admin.exams.kind.test', practice: 'admin.exams.kind.practice' } as const

export function ExamStateText({ exam }: { exam: ExamSummary }) {
  const t = useT()
  if (exam.deletedAt !== null) return <Badge variant="outline">{t('admin.exams.state.deleted')}</Badge>
  if (exam.liveVersion === null) return <Badge variant="secondary">{t('admin.exams.exam.draft')}</Badge>
  const editing = exam.status === 'draft'
  return (
    <Badge variant="exam">
      {editing ? t('admin.exams.exam.liveEditing', { version: exam.liveVersion, next: exam.versionCount + 1 }) : t('admin.exams.exam.live', { version: exam.liveVersion })}
    </Badge>
  )
}

function useUpdated() {
  const { formatDate } = useIntl()
  return (exam: ExamSummary) => formatDate(exam.updatedAt, { day: 'numeric', month: 'numeric', year: 'numeric' })
}

function TitleCell({ exam }: { exam: ExamSummary }) {
  return (
    <span className="flex min-w-0 flex-col">
      {exam.deletedAt === null ? (
        <AppLink to="/admin/exams/$examId" params={{ examId: exam.id }} data-free-name="" className="block w-fit min-w-40 rounded-md text-balance break-keep whitespace-normal type-item text-foreground underline-offset-4 hover:underline">
          {exam.title}
        </AppLink>
      ) : (
        <span data-free-name="" className="block w-fit min-w-40 text-balance break-keep whitespace-normal type-item text-muted-foreground">
          {exam.title}
        </span>
      )}
      <span className="type-meta break-all text-muted-foreground">{exam.code}</span>
    </span>
  )
}

function RowMenu({ exam, onView, trash }: { exam: ExamSummary; onView: ExamsViewProps['onView']; trash: ExamsViewProps['trash'] }) {
  const t = useT()
  const blocked = whyNotDeletable(exam)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon" aria-label={t('admin.exams.row.actions', { title: exam.title })} />}>
        <EllipsisIcon aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuGroup>
          <DropdownMenuItem onClick={() => onView(exam)}>{t('common.table.view')}</DropdownMenuItem>
          {exam.deletedAt === null ? (
            <>
              <DropdownMenuItem render={<AppLink to="/admin/exams/$examId" params={{ examId: exam.id }} />}>{t('admin.exams.open')}</DropdownMenuItem>
              <DropdownMenuItem render={<AppLink to="/admin/exams/$examId/trials" params={{ examId: exam.id }} />}>{t('exam.trial.heading')}</DropdownMenuItem>
            </>
          ) : null}
        </DropdownMenuGroup>
        {trash === null ? null : (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              {exam.deletedAt === null ? (
                <DropdownMenuItem variant="destructive" disabled={blocked !== null} onClick={() => trash.onDelete([exam])}>
                  {blocked === 'live' ? t('common.table.blocked', { action: t('common.table.delete'), reason: t('admin.exams.trash.blocked.live') }) : t('common.table.delete')}
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem onClick={() => trash.onRestore([exam])}>{t('admin.exams.trash.restore')}</DropdownMenuItem>
              )}
            </DropdownMenuGroup>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function BulkBar({ rows, trash, deletedView }: { rows: readonly ExamSummary[]; trash: NonNullable<ExamsViewProps['trash']>; deletedView: boolean }) {
  const t = useT()
  const ticked = rows.filter((row) => trash.selected.has(row.id))
  if (ticked.length === 0) return null
  return (
    <div role="region" aria-label={t('common.table.bulkActions')} className="flex flex-col gap-2 rounded-3xl bg-muted px-4 py-2 md:flex-row md:items-center md:gap-4">
      <p className="type-meta text-foreground md:flex-1">{t('common.table.selected', { count: ticked.length })}</p>
      <ActionGroup className="gap-2 md:w-auto">
        <Button variant="ghost" onClick={() => trash.onSelectedChange(new Set())}>
          {t('common.table.clearSelection')}
        </Button>
        {deletedView ? (
          <Button variant="outline" onClick={() => trash.onRestore(ticked)}>
            <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
            {t('admin.exams.trash.restoreBulk')}
          </Button>
        ) : (
          <Button variant="outline" onClick={() => trash.onDelete(ticked)}>
            <Trash2Icon data-icon="inline-start" aria-hidden="true" />
            {t('admin.exams.trash.deleteBulk')}
          </Button>
        )}
      </ActionGroup>
    </div>
  )
}

export function ExamsView({ status, rows, total, refreshing, query, onQueryChange, onClear, onRetry, onCreate, onView, trash, dialogs }: ExamsViewProps) {
  const t = useT()
  const updated = useUpdated()
  const columns: DataTableColumn<ExamSummary>[] = [
    { id: 'title', header: t('admin.exams.exam.titleLabel'), sortKey: 'title', cell: (exam) => <TitleCell exam={exam} /> },
    { id: 'state', header: t('admin.exams.stateFilter'), cell: (exam) => <ExamStateText exam={exam} /> },
    { id: 'kind', header: t('admin.exams.kind.label'), cell: (exam) => t(KIND_LABEL[exam.kind]) },
    { id: 'format', header: t('admin.exams.formatHeading'), minWidth: 'xl', cell: (exam) => exam.formatName },
    { id: 'groups', header: t('admin.exams.groupsHeading'), sortKey: 'groups', align: 'end', minWidth: 'xl', cell: (exam) => exam.groupCount },
    { id: 'updated', header: t('admin.exams.updatedHeading'), sortKey: 'updated', cell: updated },
    {
      id: 'menu',
      header: '',
      align: 'end',
      cell: (exam) => (
        <div className="flex items-center justify-end gap-1">
          {exam.deletedAt === null ? (
            <AppLink
              to="/admin/exams/$examId/trials"
              params={{ examId: exam.id }}
              className={buttonVariants({ variant: 'ghost', size: 'sm' })}
            >
              <PlayIcon data-icon="inline-start" aria-hidden="true" />
              {t('exam.trial.heading')}
            </AppLink>
          ) : null}
          <RowMenu exam={exam} onView={onView} trash={trash} />
        </div>
      ),
    },
  ]
  const kindItems = [{ value: null, label: t('admin.exams.kind.all') }, ...EXAM_KINDS.map((value) => ({ value, label: t(KIND_LABEL[value]) }))]
  const narrowed = query.search !== '' || Object.keys(query.filters).length > 0
  const sorted = query.sort.key !== EXAMS_TABLE.defaultSort.key || query.sort.dir !== EXAMS_TABLE.defaultSort.dir
  const sortColumns = columns.flatMap((column) => (column.sortKey === undefined ? [] : [{ key: column.sortKey, label: column.header }]))
  const deletedView = query.filters.state === 'deleted'
  const setFilter = (id: string, value: string | null) => {
    const filters = { ...query.filters }
    if (value === null) delete filters[id]
    else filters[id] = value
    onQueryChange({ filters })
  }
  const activeState = query.filters.state ?? null
  return (
    <div className={adminPageVariants({ measure: 'wide', density: 'compact' })}>
      <header data-part="ph" className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-balance type-title text-foreground max-md:sr-only">{t('admin.exams.title')}</h1>
          <p className="text-pretty type-meta text-muted-foreground">{t('admin.exams.subtitle')}</p>
        </div>
        <Button onClick={onCreate}>
          <PlusIcon data-icon="inline-start" aria-hidden="true" />
          {t('admin.exams.exam.add')}
        </Button>
      </header>
      <ToggleGroup
        variant="outline"
        size="sm"
        aria-label={t('admin.exams.stateFilter')}
        value={[activeState ?? 'all']}
        onValueChange={(next: string[]) => {
          const picked = next.at(-1)
          if (picked === undefined || picked === 'all') setFilter('state', null)
          else setFilter('state', picked)
        }}
        className="flex-wrap"
      >
        <ToggleGroupItem value="all">{t('admin.exams.states.all')}</ToggleGroupItem>
        {EXAM_STATES.map((value) => (
          <ToggleGroupItem key={value} value={value}>
            {t(STATE_LABEL[value])}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <DataTableToolbar
        search={<DataTableSearch value={query.search} label={t('admin.exams.search')} onSearch={(search) => onQueryChange({ search })} />}
        activeCount={Object.keys(query.filters).length + (sorted ? 1 : 0)}
        onClear={narrowed ? onClear : undefined}
      >
        <DataTableFilter label={t('admin.exams.kind.label')} value={query.filters.kind ?? null} items={kindItems} onChange={(value) => setFilter('kind', value)} />
        <DataTableSort columns={sortColumns} sort={query.sort} onSortChange={(sort) => onQueryChange({ sort })} />
      </DataTableToolbar>
      {trash === null || status !== 'ready' ? null : <BulkBar rows={rows} trash={trash} deletedView={deletedView} />}
      <DataTable
        label={t('admin.exams.title')}
        density="compact"
        columns={columns}
        rows={rows}
        rowKey={(exam) => exam.id}
        selection={trash === null ? undefined : { selected: trash.selected, onSelectedChange: trash.onSelectedChange, rowLabel: (exam) => exam.title, canSelect: (exam) => (deletedView ? exam.deletedAt !== null : whyNotDeletable(exam) === null) }}
        phoneRow={(exam, sort) => (
          <AppLink to="/admin/exams/$examId" params={{ examId: exam.id }} className="flex min-w-0 items-center gap-3 px-4 py-3.5">
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span data-free-name="" className="text-pretty break-words type-item text-foreground">
                {exam.title}
              </span>
              <span className="type-meta text-muted-foreground">
                <span className="break-all">{exam.code}</span>{'\u00a0·'} <span className="whitespace-nowrap">{t(KIND_LABEL[exam.kind])}</span>
              </span>
              {sort?.key === 'groups' ? <span className="type-meta text-muted-foreground">{t('admin.exams.exam.meta', { format: exam.formatName, count: exam.groupCount })}</span> : null}
              {sort?.key === 'updated' ? <span className="type-meta text-muted-foreground">{t('admin.exams.updatedOn', { date: updated(exam) })}</span> : null}
              <span className="flex flex-wrap gap-1.5">
                <ExamStateText exam={exam} />
              </span>
            </span>
            <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0 text-link" />
          </AppLink>
        )}
        status={status}
        refreshing={refreshing}
        sort={query.sort}
        onSort={(key) => onQueryChange({ sort: { key, dir: query.sort.key === key && query.sort.dir === 'asc' ? 'desc' : 'asc' } })}
        emptyLabel={narrowed ? t('admin.exams.noMatch') : t('admin.exams.exam.empty')}
        errorLabel={t('admin.content.loadFailed')}
        onRetry={onRetry}
      />
      {status === 'ready' && total > 0 ? (
        <DataTablePager page={query.page} size={query.size} total={total} noun={t('admin.exams.noun')} onPageChange={(page) => onQueryChange({ page })} onSizeChange={(size) => onQueryChange({ size })} />
      ) : null}
      {dialogs}
    </div>
  )
}
