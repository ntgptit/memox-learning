import { ChevronRightIcon, FlagIcon, SkipForwardIcon, TargetIcon } from 'lucide-react'
import { useIntl } from 'react-intl'

import { Progress } from '@/components/ui/progress'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useT } from '@/shared/hooks/use-t'
import { clampPercent } from '@/shared/lib/percent'
import { cn } from '@/shared/lib/utils'
import { AppLink } from '@/shared/ui'

import type { MarkRow } from '../data/exam-history'
import type { ReviewPointer } from '../data/exam-overview'
import { formatClock } from '../domain/exam-clock'
import type { Scope } from '../domain/exam-model'
import type { OverviewFigures } from '../screens/exam-detail-model'

import { EXAM_ROW_LINK, ExamGroupHeading, ExamRows } from './exam-blocks'
import { nth } from './use-part-names'
import { SKILL_LABEL, scopeName } from './use-exam-text'

export interface ExamOverviewTabProps {
  figures: OverviewFigures
  scope: Scope
  onScopeChange: (scope: Scope) => void
  scopes: readonly Scope[]
  review: { hardest: ReviewPointer | null; mostSkipped: ReviewPointer | null }
  marks: readonly MarkRow[]
}

function Figure({ label, value, index, meter }: { label: string; value: string; index: number; meter?: number }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <dt data-part={`g4/${nth('meta', index)}`} className="truncate type-meta text-muted-foreground">
        {label}
      </dt>
      <dd className="flex flex-col gap-2">
        <span data-part={`g4/${nth('h3', index)}`} className="type-stat text-foreground tabular-nums">
          {value}
        </span>
        {meter === undefined ? null : <Progress value={clampPercent(meter)} size="xs" aria-hidden="true" className="max-w-36" />}
      </dd>
    </div>
  )
}

function QuestionRow({
  number,
  attemptId,
  title,
  meta,
  kind,
}: {
  number: number
  attemptId: string | null
  title: string
  meta: string
  kind: 'hardest' | 'skipped' | 'flag'
}) {
  const Icon = kind === 'flag' ? FlagIcon : kind === 'skipped' ? SkipForwardIcon : TargetIcon
  const badgeTone =
    kind === 'hardest'
      ? 'bg-destructive-muted text-destructive'
      : kind === 'flag'
        ? 'bg-pillar-vocab text-pillar-vocab-foreground'
        : 'bg-pillar-award text-pillar-award-foreground'
  const body = (
    <>
      <span className={cn('grid size-11 shrink-0 place-items-center rounded-xl', badgeTone)}>
        <Icon aria-hidden="true" className="size-5" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="type-item text-foreground">{title}</span>
        <span className="truncate type-meta text-muted-foreground">{meta}</span>
      </span>
    </>
  )
  return (
    <li className="min-w-0">
      {attemptId === null ? (
        <div className="flex min-h-18 items-center gap-4 py-3.5">{body}</div>
      ) : (
        <AppLink to="/exams/attempts/$attemptId/review" params={{ attemptId }} search={{ q: number }} className={EXAM_ROW_LINK}>
          {body}
          <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0 text-link" />
        </AppLink>
      )}
    </li>
  )
}

export function ExamOverviewTab({ figures, scope, onScopeChange, scopes, review, marks }: ExamOverviewTabProps) {
  const t = useT()
  const intl = useIntl()
  const none = t('exam.overview.none')
  const score = (value: number | null) => (value === null ? none : figures.maxScore === null ? String(value) : t('exam.score.ofMax', { score: value, max: figures.maxScore }))
  const pointers = [
    review.hardest === null
      ? null
      : { pointer: review.hardest, kind: 'hardest' as const, meta: `${t('exam.overview.hardest')}, ${t('exam.overview.wrongTimes', { count: review.hardest.count })}` },
    review.mostSkipped === null
      ? null
      : { pointer: review.mostSkipped, kind: 'skipped' as const, meta: `${t('exam.overview.mostSkipped')}, ${t('exam.overview.skippedTimes', { count: review.mostSkipped.count })}` },
  ].filter((entry) => entry !== null)
  return (
    <div className="flex flex-col gap-8 md:gap-10">
      <section aria-label={t('exam.overview.progress')} className="flex flex-col gap-5">
        {scopes.length > 1 ? (
          <div data-filter-bar="" className="flex flex-wrap items-center justify-between gap-3">
            <ToggleGroup aria-label={t('exam.overview.scopeLabel')} value={[scope]} onValueChange={(value: string[]) => value[0] !== undefined && onScopeChange(value[0] as Scope)}>
              {scopes.map((option) => (
                <ToggleGroupItem key={option} value={option}>
                  {scopeName(t, option)}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            <p className="type-meta text-muted-foreground">{t('exam.overview.scopeNote')}</p>
          </div>
        ) : null}
        <dl data-part="g4" className="grid grid-cols-2 gap-x-6 gap-y-5 border-y border-border py-5 md:grid-cols-4 md:gap-x-8 md:gap-y-6">
          <Figure index={0} label={t('exam.overview.attemptsClosed')} value={t('exam.overview.attemptsClosedValue', { attempts: figures.attempts, closed: figures.closed })} />
          <Figure index={1} label={t('exam.result.accuracy')} value={figures.accuracy === null ? none : t('exam.overview.percent', { value: figures.accuracy })} meter={figures.accuracy ?? undefined} />
          <Figure index={2} label={t('exam.overview.answerRate')} value={figures.answerRate === null ? none : t('exam.overview.percent', { value: figures.answerRate })} meter={figures.answerRate ?? undefined} />
          <Figure index={3} label={t('exam.overview.best')} value={score(figures.best)} />
          <Figure index={4} label={t('exam.overview.average')} value={score(figures.average)} />
          <Figure index={5} label={t('exam.overview.latest')} value={score(figures.latest)} />
          <Figure index={6} label={t('exam.overview.totalTime')} value={formatClock(figures.durationMs)} />
          <Figure index={7} label={t('exam.overview.lastActivityLabel')} value={figures.lastActivityAt === null ? none : intl.formatDate(figures.lastActivityAt, { day: '2-digit', month: '2-digit' })} />
        </dl>
      </section>
      <div className={cn('grid gap-8 md:gap-10', pointers.length > 0 && 'lg:grid-cols-2')}>
        {pointers.length === 0 ? null : (
          <section aria-labelledby="exam-overview-review" data-part="review" className="flex min-w-0 flex-col">
            <ExamGroupHeading part="review/sh" id="exam-overview-review" title={t('exam.overview.review')} />
            <ExamRows>
              {pointers.map(({ pointer, kind, meta }) => (
                <QuestionRow key={meta} number={pointer.number} attemptId={pointer.attemptId} title={t('exam.result.questionNumber', { number: pointer.number })} meta={meta} kind={kind} />
              ))}
            </ExamRows>
          </section>
        )}
        <section aria-labelledby="exam-overview-marks" data-part="sec" className="flex min-w-0 flex-col">
          <ExamGroupHeading part="sec/sh" id="exam-overview-marks" title={t('exam.overview.marks')} />
          {marks.length === 0 ? (
            <div className="flex items-center gap-3 py-2 text-muted-foreground">
              <FlagIcon aria-hidden="true" className="size-4.5 shrink-0" />
              <p className="type-meta">{t('exam.overview.marksEmpty')}</p>
            </div>
          ) : (
            <ExamRows>
              {marks.map((mark) => (
                <QuestionRow
                  key={`${mark.versionId}:${mark.ref}`}
                  number={mark.number}
                  attemptId={mark.reviewAttemptId}
                  title={t('exam.overview.markRow', { number: mark.number, skill: t(SKILL_LABEL[mark.skill]) })}
                  meta={mark.note === '' ? t('exam.mark.bookmarked') : t('exam.overview.noteLine', { note: mark.note })}
                  kind="flag"
                />
              ))}
            </ExamRows>
          )}
        </section>
      </div>
    </div>
  )
}
