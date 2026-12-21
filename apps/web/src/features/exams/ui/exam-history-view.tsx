import { ChevronRightIcon, ClockIcon } from 'lucide-react'
import { useIntl } from 'react-intl'

import { Badge } from '@/components/ui/badge'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { AppLink, MiniTrophy } from '@/shared/ui'

import type { AttemptRow, ExamFormat } from '../data/exam-catalogue'
import { reachedLevel } from '../domain/exam-grading'
import { SCOPES, type Scope } from '../domain/exam-model'
import type { HistoryFigures } from '../screens/exam-history-model'

import { BACK_LINK, BackLinkContent, EXAM_BENTO_CARD, EXAM_FLOAT_TRAY, EXAM_PAGE_SHELL, EXAM_ROW_LINK, EXAM_STAGE_BAND, EXAM_STAGE_COLUMN, ExamFramedRowsSkeleton, ExamGroupHeading, ExamLoadError, ExamRows } from './exam-blocks'
import { nth } from './use-part-names'
import { OpenAttemptRowContent } from './open-attempt-row'
import { durationText, scopeLine, scopeName, type OpenAttemptItem } from './use-exam-text'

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

function Figure({ value, label, tone = 'default', part }: { value: string; label: string; tone?: 'default' | 'up' | 'down'; part: string }) {
  return (
    <div data-part={part} className="flex min-w-0 flex-col-reverse gap-0.5 rounded-2xl border border-border bg-card px-3 py-2.5 sm:px-4 sm:py-3">
      <dt data-part={`${part}/span`} className="truncate type-meta text-muted-foreground">{label}</dt>
      <dd data-part={`${part}/b`} className={cn('type-stat', tone === 'up' ? 'text-success' : tone === 'down' ? 'text-destructive' : 'text-foreground')}>{value}</dd>
    </div>
  )
}

function HistoryRow({ row, part, otherScale }: { row: AttemptRow; part: string; otherScale: boolean }) {
  const t = useT()
  const intl = useIntl()
  const when = row.submittedAt ?? row.startedAt
  const meta = t('exam.row.attemptMeta', {
    scope: scopeLine(t, row.mode, row.skill),
    duration: durationText(t, row.durationMs ?? 0),
    date: intl.formatDate(when, { day: '2-digit', month: '2-digit' }),
  })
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
            <span data-part={`${part}/rb/tt`} className="truncate type-item text-foreground">{row.examTitle}</span>
            <span data-part={`${part}/rb/st`} className="type-meta text-muted-foreground">{meta}</span>
          </span>
          <span data-part={`${part}/end`} className="flex shrink-0 flex-wrap items-center gap-2 md:gap-3">
            {row.isCurrentVersion ? null : <Badge variant="secondary">{t('exam.attempt.olderVersion')}</Badge>}
            {otherScale ? <Badge variant="secondary">{t('exam.history.otherScaleRow')}</Badge> : null}
            {row.mode === 'mock' && row.skill === null && reachedLevel(row.level) !== null ? <Badge variant="secondary">{t('exam.level', { level: reachedLevel(row.level) ?? '' })}</Badge> : null}
            <span className="type-item text-foreground tabular-nums">{score}</span>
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
  const hasFilterBar = status === 'ready'
  const scoreOf = (value: number) => (figures?.maxScore == null ? String(value) : t('exam.score.ofMax', { score: value, max: figures.maxScore }))
  return (
    <div className={EXAM_PAGE_SHELL}>
      <div className={EXAM_STAGE_COLUMN}>
        <section aria-labelledby="exam-history-title" data-part="band" className={EXAM_STAGE_BAND}>
          <div className={cn('flex flex-col gap-4 px-4 pt-4 md:px-10 md:pt-8', hasFilterBar ? 'pb-10 md:pb-14' : 'pb-6 md:pb-8')}>
            <AppLink to="/exams" className={cn(BACK_LINK, 'self-start max-md:hidden')}>
              <BackLinkContent label={t('exam.hub.title')} />
            </AppLink>
            <h1 id="exam-history-title" data-part="h1" className="type-display text-foreground max-md:sr-only">
              {t('exam.history.title')}
            </h1>
            {status === 'ready' && figures !== null ? (
              <dl data-part="stats" className={cn('grid gap-3', figures.change === null ? 'grid-cols-2' : 'grid-cols-3')}>
                <Figure part="stats/stat" value={scoreOf(figures.best)} label={t('exam.overview.best')} />
                <Figure part="stats/stat-2" value={scoreOf(figures.average)} label={t('exam.overview.average')} />
                {figures.change === null ? null : (
                  <Figure part="stats/stat-3" value={t('exam.history.change.signed', { change: figures.change })} label={t('exam.history.sinceLast')} tone={figures.change > 0 ? 'up' : figures.change < 0 ? 'down' : 'default'} />
                )}
              </dl>
            ) : null}
          </div>
        </section>
        {hasFilterBar ? (
          <div className={EXAM_FLOAT_TRAY}>
            <div data-part="cl" data-filter-bar="" className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-border bg-surface-raised p-4 shadow-popover-elevated md:px-5">
              {formats.length > 1 && formatId !== null ? (
                <Tabs value={formatId} onValueChange={(value: string) => props.onFormatChange(value)}>
                  <TabsList aria-label={t('exam.history.format')} data-part="cl/seg">
                    {formats.map((format) => (
                      <TabsTrigger key={format.id} value={format.id}>
                        {format.name}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                </Tabs>
              ) : null}
              <ToggleGroup data-part="cl/seg-2" aria-label={t('exam.history.scopeLabel')} value={[scope]} onValueChange={(value: string[]) => value[0] !== undefined && props.onScopeChange(value[0] as Scope)}>
                {SCOPES.map((option) => (
                  <ToggleGroupItem key={option} value={option}>
                    {scopeName(t, option)}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
          </div>
        ) : null}
      </div>
      <div className="mx-auto flex w-full max-w-312 flex-col gap-6 px-4 pt-6 md:px-6 md:pt-8">
        {status === 'loading' ? (
          <ExamFramedRowsSkeleton count={3} label={t('common.loading')} />
        ) : status === 'error' ? (
          <div className={EXAM_BENTO_CARD}>
            <ExamLoadError title="exam.history.errorTitle" online={props.online} onRetry={props.onRetry} />
          </div>
        ) : (
          <>
            {figures === null || figures.otherScale.size === 0 ? null : <p className="type-meta text-muted-foreground">{t('exam.history.otherScale', { count: figures.otherScale.size })}</p>}
            {running.length === 0 ? null : (
              <section aria-labelledby="exam-history-running" data-part="open" className={EXAM_BENTO_CARD}>
                <ExamGroupHeading part="open/sh" id="exam-history-running" title={t('exam.hub.open')} />
                <ExamRows data-part="open/rows">
                  {running.map((item, index) => (
                    <li key={item.attemptId} className="min-w-0">
                      <OpenAttemptRowContent item={item} part={`open/rows/${nth('row', index)}`} />
                    </li>
                  ))}
                </ExamRows>
              </section>
            )}
            <section aria-labelledby="exam-history-closed" data-part="sec" className={EXAM_BENTO_CARD}>
              <ExamGroupHeading part="sec/sh" id="exam-history-closed" title={t('exam.history.attempts')} />
              {closed.length === 0 ? (
                <Empty>
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <ClockIcon aria-hidden="true" />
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
          </>
        )}
      </div>
    </div>
  )
}
