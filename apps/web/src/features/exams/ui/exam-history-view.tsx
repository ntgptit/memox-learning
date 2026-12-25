import { ChevronRightIcon } from 'lucide-react'
import { useIntl } from 'react-intl'

import { Badge } from '@/components/ui/badge'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useT } from '@/shared/hooks/use-t'
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { cn } from '@/shared/lib/utils'
import { AppLink, CoverIllustration, EMPTY_STATE_ILLUSTRATION, MiniTrophy } from '@/shared/ui'

import type { AttemptRow, ExamFormat } from '../data/exam-catalogue'
import { reachedLevel } from '../domain/exam-grading'
import { SCOPES, type Scope } from '../domain/exam-model'
import type { HistoryFigures } from '../screens/exam-history-model'

import { BACK_LINK, BackLinkContent, EXAM_FLAT_COLUMN, EXAM_FLAT_SHELL, EXAM_ROW_LINK, ExamGroupHeading, ExamLoadError, ExamRows, ExamRowsSkeleton } from './exam-blocks'
import { OpenAttemptRowContent } from './open-attempt-row'
import { durationText, scopeLine, scopeName, type OpenAttemptItem } from './use-exam-text'
import { nth } from './use-part-names'

export interface ExamHistoryViewProps {
  status: 'loading' | 'error' | 'ready'
  online: boolean
  onRetry: () => void
  formats: readonly ExamFormat[]
  formatId: string | null
  onFormatChange: (formatId: string) => void
  scope: Scope
  onScopeChange: (scope: Scope) => void
  closed: readonly AttemptRow[]
  running: readonly OpenAttemptItem[]
  figures: HistoryFigures | null
}

function Figure({
  value,
  label,
  tone = 'default',
  part,
  className,
}: {
  value: string
  label: string
  tone?: 'default' | 'up' | 'down'
  part: string
  className?: string
}) {
  return (
    <div data-part={part} className={cn('flex min-w-0 flex-col-reverse gap-1', className)}>
      <dt data-part={`${part}/span`} className="truncate type-meta text-muted-foreground">{label}</dt>
      <dd data-part={`${part}/b`} className={cn('whitespace-nowrap type-stat tabular-nums', tone === 'up' ? 'text-success' : tone === 'down' ? 'text-destructive' : 'text-foreground')}>{value}</dd>
    </div>
  )
}

function HistoryRow({ row, part, otherScale }: { row: AttemptRow; part: string; otherScale: boolean }) {
  const t = useT()
  const intl = useIntl()
  const when = row.submittedAt ?? row.startedAt
  const meta = glueLastWord(
    t('exam.row.attemptMeta', {
      scope: scopeLine(t, row.mode, row.skill),
      duration: durationText(t, row.durationMs ?? 0),
      date: intl.formatDate(when, { day: '2-digit', month: '2-digit' }),
    }),
  )
  const score =
    row.mode === 'mock' && row.totalScore !== null && row.maxScore !== null
      ? t('exam.row.score', { score: row.totalScore, max: row.maxScore })
      : t('exam.row.correctOf', { correct: row.correctCount ?? 0, total: row.questionCount })
  return (
    <li className="min-w-0">
      <AppLink to="/exams/attempts/$attemptId/result" params={{ attemptId: row.attemptId }} data-part={part} className={EXAM_ROW_LINK}>
        <span data-part={`${part}/rlead`} className="self-start md:self-center">
          <MiniTrophy />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-1.5 md:flex-row md:items-center md:gap-4">
          <span data-part={`${part}/rb`} className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span data-part={`${part}/rb/tt`} data-free-name="" className="truncate type-item text-foreground">{row.examTitle}</span>
            <span data-part={`${part}/rb/st`} className="type-meta text-muted-foreground">{meta}</span>
          </span>
          <span data-part={`${part}/end`} className="flex shrink-0 flex-wrap items-center gap-2 md:gap-3">
            {row.isCurrentVersion ? null : <Badge variant="secondary">{t('exam.attempt.olderVersion')}</Badge>}
            {otherScale ? <Badge variant="secondary">{t('exam.history.otherScaleRow')}</Badge> : null}
            {row.mode === 'mock' && row.skill === null && reachedLevel(row.level) !== null ? <Badge variant="secondary">{t('exam.level', { level: reachedLevel(row.level) ?? '' })}</Badge> : null}
            <span className="whitespace-nowrap type-item text-foreground tabular-nums">{score}</span>
          </span>
        </span>
        <ChevronRightIcon aria-hidden="true" data-part={`${part}/go`} className="size-5 shrink-0 text-link motion-safe:transition-transform motion-safe:group-hover/row:translate-x-0.5" />
      </AppLink>
    </li>
  )
}

export function ExamHistoryView(props: ExamHistoryViewProps) {
  const t = useT()
  const { status, formats, formatId, scope, closed, running, figures } = props
  const scoreOf = (value: number) => (figures?.maxScore == null ? String(value) : t('exam.score.ofMax', { score: value, max: figures.maxScore }))
  const hasThreeFigures = status === 'ready' && figures !== null && figures.change !== null

  return (
    <div data-launch-state={status} aria-busy={status === 'loading' || undefined} className={EXAM_FLAT_SHELL}>
      <div className={EXAM_FLAT_COLUMN}>
        <header aria-labelledby="exam-history-title" className="flex flex-col gap-4">
          <AppLink to="/exams" className={cn(BACK_LINK, 'self-start max-md:hidden')}>
            <BackLinkContent label={t('exam.hub.title')} />
          </AppLink>
          <h1 id="exam-history-title" data-part="h1" className="type-display text-foreground max-md:sr-only">
            {t('exam.history.title')}
          </h1>
          {status === 'loading' ? (
            <div aria-hidden="true" className="grid grid-cols-2 gap-4 border-y border-border py-4 sm:grid-cols-3">
              <Skeleton className="h-14" />
              <Skeleton className="h-14" />
              <Skeleton className="col-span-2 h-14 sm:col-span-1" />
            </div>
          ) : status === 'ready' && figures !== null ? (
            <dl data-part="stats" className={cn('grid grid-cols-2 gap-x-6 gap-y-4 border-y border-border py-5', hasThreeFigures && 'sm:grid-cols-3')}>
              <Figure part="stats/stat" value={scoreOf(figures.best)} label={t('exam.overview.best')} />
              <Figure part="stats/stat-2" value={scoreOf(figures.average)} label={t('exam.overview.average')} />
              {figures.change === null ? null : (
                <Figure
                  part="stats/stat-3"
                  value={t('exam.history.change.signed', { change: figures.change })}
                  label={t('exam.history.sinceLast')}
                  tone={figures.change > 0 ? 'up' : figures.change < 0 ? 'down' : 'default'}
                  className="col-span-2 sm:col-span-1"
                />
              )}
            </dl>
          ) : null}
          {status === 'loading' ? (
            <div aria-hidden="true" className="flex flex-wrap items-center justify-between gap-3">
              <Skeleton className="h-11 w-44" />
              <Skeleton className="h-9 w-48" />
            </div>
          ) : status === 'ready' ? (
            <div data-part="cl" data-filter-bar="" className="flex flex-wrap items-center justify-between gap-3">
              {formats.length > 1 && formatId !== null ? (
                <div className="-my-1 w-full scrollbar-none overflow-x-auto py-1 sm:w-auto sm:max-w-full">
                  <Tabs value={formatId} onValueChange={(value: string) => props.onFormatChange(value)} className="w-full sm:min-w-64">
                    <TabsList aria-label={t('exam.history.format')} data-part="cl/seg" className="grid w-max min-w-full grid-flow-col auto-cols-fr">
                      {formats.map((format) => (
                        <TabsTrigger key={format.id} value={format.id}>
                          {format.name}
                        </TabsTrigger>
                      ))}
                    </TabsList>
                  </Tabs>
                </div>
              ) : null}
              <ToggleGroup
                data-part="cl/seg-2"
                aria-label={t('exam.history.scopeLabel')}
                value={[scope]}
                onValueChange={(value: string[]) => value[0] !== undefined && props.onScopeChange(value[0] as Scope)}
                className="flex-wrap"
              >
                {SCOPES.map((option) => (
                  <ToggleGroupItem key={option} value={option}>
                    {scopeName(t, option)}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
          ) : null}
        </header>

        {status === 'loading' ? (
          <ExamRowsSkeleton rows={3} label={t('common.loading')} />
        ) : status === 'error' ? (
          <ExamLoadError title="exam.history.errorTitle" online={props.online} onRetry={props.onRetry} />
        ) : (
          <div className="flex flex-col gap-8">
            {figures === null || figures.otherScale.size === 0 ? null : (
              <p className="text-pretty type-meta text-muted-foreground">{glueLastWord(t('exam.history.otherScale', { count: figures.otherScale.size }))}</p>
            )}
            {running.length === 0 ? null : (
              <section aria-labelledby="exam-history-running" data-part="open">
                <ExamGroupHeading part="open/sh" id="exam-history-running" title={t('exam.hub.open')} />
                <ExamRows data-part="open/rows">
                  {running.map((item, index) => (
                    <li key={item.attemptId} className="min-w-0">
                      <OpenAttemptRowContent item={item} part={`open/rows/${nth('row', index)}`} primary={index === 0} />
                    </li>
                  ))}
                </ExamRows>
              </section>
            )}
            <section aria-labelledby="exam-history-closed" data-part="sec">
              <ExamGroupHeading part="sec/sh" id="exam-history-closed" title={t('exam.history.attempts')} />
              {closed.length === 0 ? (
                <Empty className="py-6 md:py-10">
                  <EmptyHeader>
                    <EmptyMedia>
                      <CoverIllustration illustrationKey={EMPTY_STATE_ILLUSTRATION['ST-C-EXAM-HISTORY-EMPTY']} seed="ST-C-EXAM-HISTORY-EMPTY" className="size-24" />
                    </EmptyMedia>
                    <EmptyTitle>{t('exam.history.emptyTitle')}</EmptyTitle>
                    <EmptyDescription>{t('exam.history.emptyBody')}</EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                <ExamRows data-part="sec/rows">
                  {closed.map((row, index) => (
                    <HistoryRow key={row.attemptId} row={row} part={`sec/rows/${nth('row', index)}`} otherScale={figures?.otherScale.has(row.attemptId) ?? false} />
                  ))}
                </ExamRows>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  )
}
