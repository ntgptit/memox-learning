import { ArrowLeftIcon, EyeIcon, RotateCcwIcon } from 'lucide-react'
import { useIntl } from 'react-intl'

import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import type { MessageId } from '@/l10n/messages'
import { useT } from '@/shared/hooks/use-t'
import type { TableState } from '@/shared/lib/table-state'
import { AppLink, DataTable, DataTableFilter, DataTableToolbar, adminPageVariants, type DataTableColumn, type DataTableStatus } from '@/shared/ui'

import type { ClientLogIssue, ClientLogIssueStatusInput } from '../data/client-log-issues'
import type { ClientLogLevel } from '../domain/client-log-filter'
import { LOG_ISSUE_ENVS, LOG_ISSUE_PERIOD_FILTER_VALUES, LOG_ISSUE_SOURCE_FILTER_VALUES } from '../domain/log-issue-table'

import { LogIssueDialog } from './log-issue-dialog'
import { ISSUE_ENV_WORD, ISSUE_STATUS_WORD } from '../domain/log-issue-words'

const PAGE = adminPageVariants({ measure: 'wide', density: 'compact' })

const LEVEL_BADGE: Readonly<Record<ClientLogLevel, 'destructive' | 'secondary' | 'outline'>> = { error: 'destructive', warn: 'secondary', info: 'outline' }
const LEVEL_WORD: Readonly<Record<ClientLogLevel, MessageId>> = { error: 'admin.logs.level.error', warn: 'admin.logs.level.warn', info: 'admin.logs.level.info' }
const SOURCE_WORD: Readonly<Record<string, MessageId>> = { automated: 'admin.logIssues.source.automated', all: 'admin.logIssues.source.all' }

export interface LogIssuesViewProps {
  status: DataTableStatus
  issues: readonly ClientLogIssue[]
  query: TableState
  onQueryChange: (change: Partial<TableState>) => void
  onRetry: () => void
  viewing: ClientLogIssue | null
  onView: (issue: ClientLogIssue | null) => void
  onSave: (input: ClientLogIssueStatusInput) => Promise<void>
}

function useWhen() {
  const { formatDate } = useIntl()
  return (at: string) => formatDate(at, { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'numeric' })
}

function IssueFlags({ issue }: { issue: ClientLogIssue }) {
  const t = useT()
  return (
    <span className="flex flex-wrap gap-1.5">
      <Badge variant={LEVEL_BADGE[issue.level]}>{t(LEVEL_WORD[issue.level])}</Badge>
      {issue.isRegressed ? <Badge variant="destructive">{t('admin.logIssues.regressed')}</Badge> : null}
      {issue.isNew ? <Badge variant="secondary">{t('admin.logIssues.new')}</Badge> : null}
      {issue.status === 'open' ? null : <Badge variant="outline">{t(ISSUE_STATUS_WORD[issue.status])}</Badge>}
    </span>
  )
}

function Filters({ query, onQueryChange }: Pick<LogIssuesViewProps, 'query' | 'onQueryChange'>) {
  const t = useT()
  const setFilter = (id: string, value: string | null) => {
    const filters = { ...query.filters }
    if (value === null) delete filters[id]
    else filters[id] = value
    onQueryChange({ filters })
  }
  const periodItems = [{ value: null, label: t('admin.logs.periods.7d') }, ...LOG_ISSUE_PERIOD_FILTER_VALUES.map((value) => ({ value, label: t(`admin.logs.periods.${value}`) }))]
  const envItems = [{ value: null, label: t('admin.logIssues.env.all') }, ...LOG_ISSUE_ENVS.map((value) => ({ value, label: t(ISSUE_ENV_WORD[value] ?? 'admin.logIssues.env.all') }))]
  const sourceItems = [{ value: null, label: t('admin.logIssues.source.people') }, ...LOG_ISSUE_SOURCE_FILTER_VALUES.map((value) => ({ value, label: t(SOURCE_WORD[value] ?? 'admin.logIssues.source.all') }))]
  return (
    <>
      <DataTableFilter label={t('admin.logs.periodFilter')} value={query.filters.period ?? null} items={periodItems} onChange={(value) => setFilter('period', value)} />
      <DataTableFilter label={t('admin.logIssues.envFilter')} value={query.filters.env ?? null} items={envItems} onChange={(value) => setFilter('env', value)} />
      <DataTableFilter label={t('admin.logIssues.sourceFilter')} value={query.filters.source ?? null} items={sourceItems} onChange={(value) => setFilter('source', value)} />
    </>
  )
}

export function LogIssuesView({ status, issues, query, onQueryChange, onRetry, viewing, onView, onSave }: LogIssuesViewProps) {
  const t = useT()
  const when = useWhen()
  const viewButton = (issue: ClientLogIssue) => (
    <Button variant="ghost" size="icon-sm" aria-label={`${t('admin.logIssues.view')}: ${issue.sampleMessage}`} onClick={() => onView(issue)}>
      <EyeIcon aria-hidden="true" />
    </Button>
  )
  const week = (issue: ClientLogIssue) => (
    <span className="font-mono tabular-nums text-muted-foreground" aria-label={t('admin.logIssues.weekLabel', { counts: issue.daily.join(', ') })}>
      {issue.daily.join(' ')}
    </span>
  )
  const columns: DataTableColumn<ClientLogIssue>[] = [
    {
      id: 'issue',
      header: t('admin.logIssues.issueHeading'),
      cell: (issue) => (
        <span className="flex max-w-xl min-w-56 flex-col gap-1 whitespace-normal">
          <IssueFlags issue={issue} />
          <span className="line-clamp-2 break-words text-foreground">{issue.sampleMessage}</span>
          <span className="type-meta text-muted-foreground">{issue.logger}</span>
        </span>
      ),
    },
    { id: 'sessions', header: t('admin.logIssues.sessionsHeading'), align: 'end', cell: (issue) => <span className="tabular-nums">{issue.sessions}</span> },
    { id: 'lines', header: t('admin.logIssues.linesHeading'), align: 'end', minWidth: 'xl', cell: (issue) => <span className="tabular-nums">{issue.lines}</span> },
    { id: 'week', header: t('admin.logIssues.weekHeading'), minWidth: 'xl', cell: week },
    { id: 'last', header: t('admin.logs.lastHeading'), cell: (issue) => <span className="tabular-nums">{when(issue.lastSeen)}</span> },
    { id: 'view', header: t('common.table.actions'), align: 'end', cell: viewButton },
  ]
  const filterCount = Object.keys(query.filters).length
  return (
    <div className={PAGE}>
      <AppLink to="/admin/logs" className={buttonVariants({ variant: 'ghost', size: 'sm', className: 'self-start' })}>
        <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
        {t('admin.logIssues.byAccount')}
      </AppLink>
      <header data-part="ph" className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-balance type-title text-foreground md:max-lg:type-heading">{t('admin.logIssues.title')}</h1>
          <p className="text-pretty type-meta text-muted-foreground">{t('admin.logIssues.subtitle')}</p>
        </div>
        <Button variant="outline" onClick={onRetry}>
          <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
          {t('admin.logs.refresh')}
        </Button>
      </header>
      <DataTableToolbar search={null} activeCount={filterCount} onClear={filterCount > 0 ? () => onQueryChange({ filters: {} }) : undefined}>
        <Filters query={query} onQueryChange={onQueryChange} />
      </DataTableToolbar>
      <DataTable
        label={t('admin.logIssues.title')}
        density="compact"
        activeRowKey={viewing?.fingerprint ?? null}
        columns={columns}
        rows={issues}
        rowKey={(issue) => issue.fingerprint}
        phoneRow={(issue) => (
          <div className="flex min-w-0 items-start gap-3 px-4 py-3">
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <IssueFlags issue={issue} />
              <span className="line-clamp-2 type-body break-words text-foreground">{issue.sampleMessage}</span>
              <span className="text-pretty type-meta text-muted-foreground">
                {t('admin.logIssues.phoneMeta', { lines: issue.lines, sessions: issue.sessions, date: when(issue.lastSeen) })}
              </span>
            </span>
            {viewButton(issue)}
          </div>
        )}
        status={status}
        emptyLabel={t('admin.logIssues.empty')}
        errorLabel={t('admin.logIssues.loadFailed')}
        onRetry={onRetry}
      />
      <LogIssueDialog issue={viewing} when={when} onClose={() => onView(null)} onSave={onSave} />
    </div>
  )
}
