import { CheckIcon, ChevronDownIcon, ChevronRightIcon, PlusIcon, RotateCcwIcon, SearchIcon, XIcon } from 'lucide-react'
import { useState, type CSSProperties, type ReactNode } from 'react'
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
import { AppLink, ExamPaper, MiniSheet, ObjectCompact, SectionSurface, StagePageShell, sectionSurfaceClassName } from '@/shared/ui'

import type { MyExam } from '../data/my-content-rpc'

import { TeachAreaTabs } from './teach-area-tabs'

type ExamStatusFilter = 'all' | 'draft' | 'published'

const CARD_ROW = sectionSurfaceClassName({
  className:
    'flex h-full flex-col gap-3 p-5 motion-safe:transition motion-safe:duration-200 motion-safe:ease-out hover:border-ring hover:shadow-card-hover motion-safe:hover:-translate-y-0.5',
})
const ARCHIVED_ROW = 'flex min-h-18 min-w-0 items-center gap-4 rounded-2xl py-3 motion-safe:transition-colors hover:bg-muted/60'

export interface TeachExamsViewProps {
  status: 'loading' | 'error' | 'ready'
  onRetry: () => void
  exams: readonly MyExam[]
  onCreate: () => void
  dialog: ReactNode
}

function normalizeSearch(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim()
}

function progressStyle(count: number, total: number): CSSProperties {
  const share = total <= 0 ? 0 : Math.min(1, Math.max(0, count / total))
  return { '--fill': `${Math.round(share * 1000) / 10}%` } as CSSProperties
}

function matchesExam(exam: MyExam, query: string, filter: ExamStatusFilter) {
  if (filter !== 'all' && exam.status !== filter) return false
  if (query === '') return true
  return normalizeSearch(exam.title).includes(query) || normalizeSearch(exam.code).includes(query)
}

function ExamCard({ exam }: { exam: MyExam }) {
  const t = useT()
  const missing = Math.max(0, exam.totalQuestions - exam.questionCount)
  const meta = [t('class.exams.rowMeta', { format: exam.formatName, count: exam.questionCount, total: exam.totalQuestions }), missing > 0 ? t('class.exams.missing', { count: missing }) : null].filter((part) => part !== null).join('. ')
  return (
    <li className="@container min-w-0">
      <AppLink data-slot="section-surface" data-surface="raised" to="/teach/exams/$examId" params={{ examId: exam.id }} className={CARD_ROW}>
        <span aria-hidden="true" className="h-1 self-stretch border-t-2 border-b border-t-pillar-exam-foreground/50 border-b-pillar-exam-foreground/25" />
        <span className="flex min-w-0 items-start gap-3">
          <MiniSheet />
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="text-pretty type-item text-foreground">{exam.title}</span>
            <span className="text-pretty type-meta text-muted-foreground tabular-nums">{meta}</span>
            <span className="break-all type-meta text-muted-foreground">{exam.code}</span>
          </span>
          <ChevronRightIcon aria-hidden="true" className="mt-1 size-5 shrink-0 text-link" />
        </span>
        <span className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-1">
          <span aria-hidden="true" className="relative block h-2 min-w-28 flex-1 overflow-hidden rounded-full bg-rail">
            {exam.questionCount <= 0 || exam.totalQuestions <= 0 ? null : <span style={progressStyle(exam.questionCount, exam.totalQuestions)} className="absolute inset-y-0 left-0 w-(--fill) rounded-full bg-rail-fill" />}
          </span>
          {exam.status === 'published' ? (
            <Badge variant="success">
              <CheckIcon data-icon="inline-start" aria-hidden="true" />
              {t('class.exams.statusPublished')}
            </Badge>
          ) : (
            <Badge variant="secondary">{t('class.exams.statusDraft')}</Badge>
          )}
        </span>
      </AppLink>
    </li>
  )
}

function ExamLine({ exam }: { exam: MyExam }) {
  const t = useT()
  const missing = Math.max(0, exam.totalQuestions - exam.questionCount)
  const meta = [t('class.exams.rowMeta', { format: exam.formatName, count: exam.questionCount, total: exam.totalQuestions }), missing > 0 ? t('class.exams.missing', { count: missing }) : null].filter((part) => part !== null).join('. ')
  return (
    <li className="min-w-0">
      <AppLink to="/teach/exams/$examId" params={{ examId: exam.id }} className={ARCHIVED_ROW}>
        <MiniSheet />
        <span className="flex min-w-0 flex-1 flex-col gap-1 md:flex-row md:items-center md:gap-4">
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="truncate type-item text-foreground">{exam.title}</span>
            <span className="type-meta text-muted-foreground tabular-nums">{meta}</span>
          </span>
          <span className="flex shrink-0 items-center gap-3">
            {exam.status === 'published' ? (
              <Badge variant="success">
                <CheckIcon data-icon="inline-start" aria-hidden="true" />
                {t('class.exams.statusPublished')}
              </Badge>
            ) : (
              <Badge variant="secondary">{t('class.exams.statusDraft')}</Badge>
            )}
            <ChevronRightIcon aria-hidden="true" className="size-5 text-link" />
          </span>
        </span>
      </AppLink>
    </li>
  )
}

function ExamSummaryStrip({ exams }: { exams: readonly MyExam[] }) {
  const t = useT()
  const { formatNumber } = useIntl()
  const publishedCount = exams.filter((exam) => exam.status === 'published').length
  const draftCount = exams.length - publishedCount
  const items = [
    { label: t('class.exams.summaryTotal'), value: exams.length },
    { label: t('class.exams.summaryPublished'), value: publishedCount },
    { label: t('class.exams.summaryDraft'), value: draftCount },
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

export function TeachExamsView({ status, onRetry, exams, onCreate, dialog }: TeachExamsViewProps) {
  const t = useT()
  const { locale } = useIntl()
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<ExamStatusFilter>('all')
  const current = exams.filter((exam) => exam.archivedAt === null)
  const archived = exams.filter((exam) => exam.archivedAt !== null)
  const empty = status === 'ready' && exams.length === 0
  const showTray = status === 'ready' && current.length > 0
  const normalizedQuery = normalizeSearch(query)
  const filtered = current.filter((exam) => matchesExam(exam, normalizedQuery, statusFilter))
  const areaTitle = t('class.exams.areaTitle')
  return (
    <>
      <StagePageShell
        surface="stage"
        tone="exam"
        band={
          <header className="flex flex-wrap items-center justify-between gap-4 px-4 pt-4 pb-6 md:px-10 md:pt-7 md:pb-10">
            <div className="flex flex-wrap items-center gap-4 md:gap-6">
              <h1 aria-label={areaTitle} className="max-w-3xl text-balance type-display text-foreground max-md:sr-only">
                {glueLastWord(areaTitle)}
              </h1>
              <TeachAreaTabs current="exams" />
            </div>
            {empty ? null : (
              <Button size="lg" onClick={onCreate}>
                <PlusIcon data-icon="inline-start" aria-hidden="true" />
                {t('class.exams.createShort')}
              </Button>
            )}
          </header>
        }
        bodyClassName="gap-6 pt-6 md:gap-8 md:pt-8"
      >
        {showTray ? (
          <SectionSurface surface="tray" className="flex flex-col gap-6 p-4 md:p-5">
            <ExamSummaryStrip exams={current} />
            <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between md:gap-3">
              <div role="search" className="w-full md:max-w-xs md:flex-1">
                <InputGroup size="compact">
                  <InputGroupAddon>
                    <SearchIcon aria-hidden="true" />
                  </InputGroupAddon>
                  <InputGroupInput
                    type="text"
                    enterKeyHint="search"
                    aria-label={t('class.exams.searchLabel')}
                    placeholder={t('class.exams.searchPlaceholder')}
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
                  aria-label={t('class.exams.filterLabel')}
                  value={[statusFilter]}
                  onValueChange={(value: string[]) => {
                    const next = value[0]
                    if (next === 'all' || next === 'draft' || next === 'published') setStatusFilter(next)
                  }}
                  className="flex-wrap"
                >
                  <ToggleGroupItem value="all">{t('class.exams.filterAll')}</ToggleGroupItem>
                  <ToggleGroupItem value="draft">{t('class.exams.statusDraft')}</ToggleGroupItem>
                  <ToggleGroupItem value="published">{t('class.exams.statusPublished')}</ToggleGroupItem>
                </ToggleGroup>
              </div>
            </div>
          </SectionSurface>
        ) : null}
        {status === 'loading' ? (
          <SectionSurface role="status" aria-label={t('common.loading')} className="grid gap-4 p-5 md:p-6 lg:grid-cols-2">
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
          </SectionSurface>
        ) : status === 'error' ? (
          <Alert variant="destructive">
            <AlertTitle>{t('class.exams.errorTitle')}</AlertTitle>
            <AlertDescription>{t('class.exams.errorBody')}</AlertDescription>
            <AlertAction>
              <Button variant="outline" size="sm" onClick={onRetry}>
                <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
                {t('common.retry')}
              </Button>
            </AlertAction>
          </Alert>
        ) : exams.length === 0 ? (
          <SectionSurface density="flush">
            <Empty>
              <EmptyHeader>
                <EmptyMedia>
                  <ObjectCompact fit="small">
                    <ExamPaper size="md" lang={locale} label={t('class.exams.paperLabel')} />
                  </ObjectCompact>
                </EmptyMedia>
                <EmptyTitle>{t('class.exams.emptyTitle')}</EmptyTitle>
                <EmptyDescription>{t('class.exams.emptyBody')}</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button size="lg" onClick={onCreate}>
                  <PlusIcon data-icon="inline-start" aria-hidden="true" />
                  {t('class.exams.create')}
                </Button>
              </EmptyContent>
            </Empty>
          </SectionSurface>
        ) : (
          <>
            {current.length === 0 ? null : filtered.length === 0 ? (
              <SectionSurface className="flex flex-col items-start gap-3 p-6">
                <p className="type-body text-muted-foreground">{t('class.exams.noMatch')}</p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setQuery('')
                    setStatusFilter('all')
                  }}
                >
                  {t('class.mine.filterReset')}
                </Button>
              </SectionSurface>
            ) : (
              <ul aria-label={t('class.exams.title')} className="grid min-w-0 items-stretch gap-6 lg:grid-cols-2 lg:*:last:odd:col-span-2 large-type:lg:grid-cols-1 large-type:lg:*:last:odd:col-span-1">
                {filtered.map((exam) => (
                  <ExamCard key={exam.id} exam={exam} />
                ))}
              </ul>
            )}
            {archived.length === 0 ? null : (
              <SectionSurface density="flush" className="px-5 py-2 md:px-6">
                <Collapsible>
                  <CollapsibleTrigger className="group flex min-h-11 items-center gap-2">
                    <span className="type-label text-muted-foreground">{t('class.exams.archived', { count: archived.length })}</span>
                    <ChevronDownIcon aria-hidden="true" className="size-4 text-muted-foreground group-data-panel-open:rotate-180 motion-safe:transition-transform" />
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <ul aria-label={t('class.exams.archivedLabel')} className="flex flex-col divide-y divide-border border-t border-border">
                      {archived.map((exam) => (
                        <ExamLine key={exam.id} exam={exam} />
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
