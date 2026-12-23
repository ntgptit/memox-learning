import { ArchiveIcon, ChevronDownIcon, ChevronRightIcon, LockIcon, PlusIcon, RotateCcwIcon, SearchIcon, WifiOffIcon, XIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useIntl } from 'react-intl'

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group'
import { Skeleton } from '@/components/ui/skeleton'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useT } from '@/shared/hooks/use-t'
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { AppLink, CoverIllustration, EMPTY_STATE_ILLUSTRATION, SectionSurface, StagePageShell, sectionSurfaceClassName } from '@/shared/ui'

import { ClassMarkTile } from './class-mark-tile'
import { TeachAreaTabs } from './teach-area-tabs'

export interface TeachingClassRow {
  id: string
  name: string
  mark: string
  studentCount: number
  code: string | null
}

export interface TeachingClassesViewProps {
  status: 'loading' | 'error' | 'offline' | 'ready'
  onRetry: () => void
  classes: readonly TeachingClassRow[]
  archived: readonly TeachingClassRow[]
  onCreate: () => void
  dialog: ReactNode
}

type CodeFilter = 'all' | 'open' | 'off'

const nth = (base: string, index: number) => (index === 0 ? base : `${base}-${index + 1}`)
const CARD_ROW = sectionSurfaceClassName({
  className:
    'flex h-full flex-col gap-3 p-5 motion-safe:transition motion-safe:duration-200 motion-safe:ease-out hover:border-ring hover:shadow-card-hover motion-safe:hover:-translate-y-0.5',
})
const ARCHIVED_ROW = 'flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl py-3 motion-safe:transition-colors hover:bg-muted/60 md:flex-nowrap'

function normalizeSearch(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim()
}

function matchesClass(row: TeachingClassRow, query: string, filter: CodeFilter) {
  if (filter === 'open' && row.code === null) return false
  if (filter === 'off' && row.code !== null) return false
  if (query === '') return true
  if (normalizeSearch(row.name).includes(query)) return true
  if (row.code === null) return false
  const compactQuery = query.replace(/\s+/g, '')
  const code = normalizeSearch(row.code)
  return code.includes(query) || code.replace(/\s+/g, '').includes(compactQuery)
}

function ClassLine({ row, part, variant }: { row: TeachingClassRow; part: string; variant: 'card' | 'row' }) {
  const t = useT()
  const students = t('class.row.students', { count: row.studentCount })
  if (variant === 'card') {
    return (
      <li className="@container min-w-0">
        <AppLink data-slot="section-surface" data-surface="raised" data-part={part} to="/teach/classes/$classId" params={{ classId: row.id }} className={CARD_ROW}>
          <span className="flex min-w-0 items-start gap-4">
            <ClassMarkTile part={`${part}/rlead`} size="sm" mark={row.mark} />
            <span data-part={`${part}/rb`} className="flex min-w-0 flex-1 flex-col gap-1">
              <span data-part={`${part}/rb/tt`} className="text-pretty type-item text-foreground">{row.name}</span>
              <span data-part={`${part}/rb/st`} className="text-pretty type-meta text-muted-foreground tabular-nums">{row.code === null ? students : `${students}. ${t('class.row.code', { code: row.code })}`}</span>
            </span>
            <ChevronRightIcon aria-hidden="true" className="mt-1 size-5 shrink-0 text-link" />
          </span>
          {row.code === null ? (
            <span data-part={`${part}/end`} className="flex items-center gap-2 pl-15">
              <Badge variant="secondary">
                <LockIcon data-icon="inline-start" aria-hidden="true" />
                {t('class.row.codeOffChip')}
              </Badge>
            </span>
          ) : null}
        </AppLink>
      </li>
    )
  }
  return (
    <li className="min-w-0">
      <AppLink data-part={part} to="/teach/classes/$classId" params={{ classId: row.id }} className={ARCHIVED_ROW}>
        <ClassMarkTile part={`${part}/rlead`} size="sm" mark={row.mark} />
        <span data-part={`${part}/rb`} className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span data-part={`${part}/rb/tt`} className="text-pretty type-item text-foreground">{row.name}</span>
          <span data-part={`${part}/rb/st`} className="text-pretty type-meta text-muted-foreground tabular-nums">{row.code === null ? students : `${students}. ${t('class.row.code', { code: row.code })}`}</span>
        </span>
        {row.code === null ? (
          <span data-part={`${part}/end`} className="flex items-center gap-3 max-md:w-full max-md:pl-15 md:ml-auto">
            <Badge variant="secondary">
              <LockIcon data-icon="inline-start" aria-hidden="true" />
              {t('class.row.codeOffChip')}
            </Badge>
            <ChevronRightIcon aria-hidden="true" className="size-5 text-link" />
          </span>
        ) : (
          <ChevronRightIcon aria-hidden="true" className="ml-auto size-5 shrink-0 text-link" />
        )}
      </AppLink>
    </li>
  )
}

function SummaryStrip({ classes }: { classes: readonly TeachingClassRow[] }) {
  const t = useT()
  const { formatNumber } = useIntl()
  const totalStudents = classes.reduce((sum, item) => sum + item.studentCount, 0)
  const openCodes = classes.filter((item) => item.code !== null).length
  const items = [
    { label: t('class.teach.summaryClasses'), value: classes.length },
    { label: t('class.teach.summaryStudents'), value: totalStudents },
    { label: t('class.teach.summaryOpenCodes'), value: openCodes },
  ]
  return (
    <dl className="flex flex-wrap gap-x-8 gap-y-2 border-b border-border pb-4">
      {items.map((item) => (
        <div key={item.label} className="flex flex-col-reverse gap-1">
          <dt className="type-meta text-muted-foreground">{item.label}</dt>
          <dd className="type-stat text-foreground tabular-nums">{formatNumber(item.value)}</dd>
        </div>
      ))}
    </dl>
  )
}

export function TeachingClassesView({ status, onRetry, classes, archived, onCreate, dialog }: TeachingClassesViewProps) {
  const t = useT()
  const [query, setQuery] = useState('')
  const [codeFilter, setCodeFilter] = useState<CodeFilter>('all')
  const empty = status === 'ready' && classes.length === 0
  const showTray = status === 'ready' && classes.length > 0
  const normalizedQuery = normalizeSearch(query)
  const filtered = classes.filter((row) => matchesClass(row, normalizedQuery, codeFilter))
  const areaTitle = t('class.exams.areaTitle')
  return (
    <>
      <StagePageShell
        surface="stage"
        tone="class"
        band={
          <header data-part="ph" className="flex flex-wrap items-center justify-between gap-4 px-4 pt-4 pb-6 md:px-10 md:pt-7 md:pb-10">
            <div className="flex flex-wrap items-center gap-4 md:gap-6">
              <h1 data-part="ph/h1" aria-label={areaTitle} className="max-w-3xl text-balance type-display text-foreground max-md:sr-only">
                {glueLastWord(areaTitle)}
              </h1>
              <TeachAreaTabs current="classes" />
            </div>
            {empty ? null : (
              <Button data-part="panel/create" size="lg" onClick={onCreate}>
                <PlusIcon data-icon="inline-start" aria-hidden="true" />
                {t('class.teach.create')}
              </Button>
            )}
          </header>
        }
        bodyClassName="gap-6 pt-6 md:gap-8 md:pt-8"
      >
        {showTray ? (
          <SectionSurface surface="tray" className="flex flex-col gap-6 p-4 md:p-5">
            <SummaryStrip classes={classes} />
            <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between md:gap-3">
              <div role="search" className="w-full md:max-w-xs md:flex-1">
                <InputGroup size="compact">
                  <InputGroupAddon>
                    <SearchIcon aria-hidden="true" />
                  </InputGroupAddon>
                  <InputGroupInput
                    type="text"
                    enterKeyHint="search"
                    aria-label={t('class.teach.searchLabel')}
                    placeholder={t('class.teach.searchPlaceholder')}
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                  />
                  {query === '' ? null : (
                    <InputGroupAddon align="inline-end">
                      <InputGroupButton size="icon-sm" aria-label={t('common.table.clearSearch')} onClick={() => setQuery('')}>
                        <XIcon aria-hidden="true" />
                      </InputGroupButton>
                    </InputGroupAddon>
                  )}
                </InputGroup>
              </div>
              <div data-filter-bar="">
                <ToggleGroup
                  aria-label={t('class.teach.codeFilterLabel')}
                  value={[codeFilter]}
                  onValueChange={(value: string[]) => {
                    const next = value[0]
                    if (next === 'all' || next === 'open' || next === 'off') setCodeFilter(next)
                  }}
                  className="flex-wrap"
                >
                  <ToggleGroupItem value="all">{t('class.teach.codeFilterAll')}</ToggleGroupItem>
                  <ToggleGroupItem value="open">{t('class.teach.codeFilterOpen')}</ToggleGroupItem>
                  <ToggleGroupItem value="off">{t('class.teach.codeFilterOff')}</ToggleGroupItem>
                </ToggleGroup>
              </div>
            </div>
          </SectionSurface>
        ) : null}
        {status === 'loading' ? (
          <SectionSurface role="status" aria-label={t('common.loading')} className="grid gap-4 p-5 md:grid-cols-2 md:p-6">
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
          </SectionSurface>
        ) : status === 'error' || status === 'offline' ? (
          <Alert variant={status === 'offline' ? 'default' : 'destructive'}>
            {status === 'offline' ? <WifiOffIcon aria-hidden="true" /> : null}
            <AlertTitle>{t(status === 'offline' ? 'class.myClasses.offlineTitle' : 'class.teach.errorTitle')}</AlertTitle>
            <AlertDescription>{t(status === 'offline' ? 'class.myClasses.offlineBody' : 'class.teach.errorBody')}</AlertDescription>
            <AlertAction>
              <Button variant="outline" size="sm" onClick={onRetry}>
                <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
                {t('common.retry')}
              </Button>
            </AlertAction>
          </Alert>
        ) : (
          <>
            {empty ? (
              <SectionSurface density="flush">
                <Empty>
                  <EmptyHeader>
                    <EmptyMedia>
                      <CoverIllustration illustrationKey={EMPTY_STATE_ILLUSTRATION['ST-C-TEACH-CLASSES-EMPTY']} seed="ST-C-TEACH-CLASSES-EMPTY" className="size-28" />
                    </EmptyMedia>
                    <EmptyTitle>{t('class.teach.emptyTitle')}</EmptyTitle>
                    <EmptyDescription>{t('class.teach.emptyBody')}</EmptyDescription>
                  </EmptyHeader>
                  <EmptyContent>
                    <Button data-part="panel/create" size="lg" onClick={onCreate}>
                      <PlusIcon data-icon="inline-start" aria-hidden="true" />
                      {t('class.teach.create')}
                    </Button>
                  </EmptyContent>
                </Empty>
              </SectionSurface>
            ) : filtered.length === 0 ? (
              <SectionSurface className="flex flex-col items-start gap-3 p-6">
                <p className="type-body text-muted-foreground">{t('class.teach.noMatch')}</p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setQuery('')
                    setCodeFilter('all')
                  }}
                >
                  {t('class.mine.filterReset')}
                </Button>
              </SectionSurface>
            ) : (
              <ul data-part="panel" aria-label={t('class.teach.listLabel')} className="grid min-w-0 grid-cols-1 items-stretch gap-6 md:grid-cols-2 lg:grid-cols-3 large-type:lg:grid-cols-2">
                {filtered.map((row, index) => (
                  <ClassLine key={row.id} row={row} part={`panel/${nth('row', index)}`} variant="card" />
                ))}
              </ul>
            )}
            {archived.length === 0 ? null : (
              <SectionSurface data-part="arch" density="flush" className="px-5 py-2 md:px-6">
                <Collapsible>
                  <CollapsibleTrigger render={<Button type="button" variant="row" size="row" className="group gap-4 px-0 py-3" />}>
                    <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-2xl bg-secondary text-muted-foreground">
                      <ArchiveIcon className="size-5" />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="type-item text-foreground">{t('class.teach.archivedRow', { count: archived.length })}</span>
                      <span className="type-meta text-muted-foreground">{t('class.teach.archivedHint')}</span>
                    </span>
                    <ChevronDownIcon aria-hidden="true" className="size-5 shrink-0 text-link group-data-panel-open:rotate-180 motion-safe:transition-transform" />
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <ul aria-label={t('class.teach.archivedLabel')} className="flex flex-col divide-y divide-border border-t border-border">
                      {archived.map((row, index) => (
                        <ClassLine key={row.id} row={row} part={`arch/${nth('row', index)}`} variant="row" />
                      ))}
                    </ul>
                  </CollapsibleContent>
                </Collapsible>
              </SectionSurface>
            )}
          </>
        )}
      </StagePageShell>
      {dialog}
    </>
  )
}
