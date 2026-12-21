import { ChevronLeftIcon, ChevronRightIcon, RotateCcwIcon } from 'lucide-react'
import { useIntl } from 'react-intl'

import { Alert, AlertAction, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useT } from '@/shared/hooks/use-t'
import { adminPageVariants, AppLink } from '@/shared/ui'

import type { ExamVersionReport } from '../data/exam-report-admin'
import { HARD_RATE, questionRates } from '../domain/exam-report'

export interface ExamReportViewProps {
  status: 'loading' | 'error' | 'offline' | 'ready'
  examId: string
  title: string
  reports: readonly ExamVersionReport[]
  versionId: string | null
  onVersionChange: (versionId: string) => void
  hardOnly: boolean
  onHardOnlyChange: (hardOnly: boolean) => void
  onRetry: () => void
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-2xl border border-border bg-surface-raised p-4 shadow-card-rest">
      <dt className="type-meta text-muted-foreground">{label}</dt>
      <dd className="type-stat text-foreground tabular-nums">{value}</dd>
    </div>
  )
}

function VersionReport({ examId, report, hardOnly, onHardOnlyChange }: { examId: string; report: ExamVersionReport; hardOnly: boolean; onHardOnlyChange: (hardOnly: boolean) => void }) {
  const t = useT()
  const { formatNumber } = useIntl()
  const rates = questionRates(report.questions, report.firstNumber)
  const hard = rates.filter((row) => row.rate !== null && row.rate < HARD_RATE)
  const shown = hardOnly ? hard : rates
  const score = (value: number | null) => (value === null ? t('admin.exams.report.none') : formatNumber(value, { maximumFractionDigits: 1 }))
  return (
    <div className="flex min-w-0 flex-col gap-10">
      <section aria-label={t('admin.exams.report.version', { version: report.version })} className="flex flex-col gap-4">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
          <Stat label={t('admin.exams.report.attempts')} value={formatNumber(report.attempts)} />
          <Stat label={t('admin.exams.report.finished')} value={formatNumber(report.finished)} />
          <Stat label={t('admin.exams.report.average')} value={score(report.averageScore)} />
          <Stat label={t('admin.exams.report.best')} value={score(report.bestScore)} />
        </dl>
        <p className="text-pretty type-meta text-muted-foreground">{t('admin.exams.report.modes', { mock: report.mockFinished, practice: report.practiceFinished })}</p>
      </section>
      <section aria-labelledby="report-questions" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <h2 id="report-questions" className="type-heading text-foreground">
            {t('admin.exams.report.questions')}
          </h2>
          {report.finished === 0 ? null : (
            <ToggleGroup aria-label={t('admin.exams.report.questions')} value={[hardOnly ? 'hard' : 'all']} onValueChange={(value: string[]) => value[0] !== undefined && onHardOnlyChange(value[0] === 'hard')}>
              <ToggleGroupItem value="all">{t('admin.exams.report.filterAll')}</ToggleGroupItem>
              <ToggleGroupItem value="hard">{t('admin.exams.report.filterHard', { count: hard.length })}</ToggleGroupItem>
            </ToggleGroup>
          )}
        </div>
        {report.finished === 0 ? (
          <p className="rounded-3xl border border-dashed border-border px-5 py-10 text-center type-body text-muted-foreground">{t('admin.exams.report.noAttempts')}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card">
            {shown.map((row) => (
              <li key={row.ref}>
                <AppLink
                  to="/admin/exams/$examId/review"
                  params={{ examId }}
                  search={{ version: report.versionId, q: row.number }}
                  className="flex min-w-0 items-center gap-4 px-4 py-3 hover:bg-muted"
                >
                  <span className="flex w-24 shrink-0 items-center gap-2 type-item text-foreground">
                    {t('admin.exams.report.row', { number: row.number })}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-2">
                    <Progress value={row.rate === null ? 0 : row.rate * 100} aria-label={t('admin.exams.report.row', { number: row.number })} />
                    <span className="flex flex-wrap items-center gap-2 type-meta text-muted-foreground tabular-nums">
                      {row.rate === null ? t('admin.exams.report.none') : t('admin.exams.report.rate', { percent: formatNumber(row.rate, { style: 'percent' }), correct: row.correct, answered: row.answered })}
                      {row.rate !== null && row.rate < HARD_RATE ? <Badge variant="outline">{t('admin.exams.report.hard')}</Badge> : null}
                    </span>
                  </span>
                  <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0 text-link" />
                </AppLink>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

export function ExamReportView({ status, examId, title, reports, versionId, onVersionChange, hardOnly, onHardOnlyChange, onRetry }: ExamReportViewProps) {
  const t = useT()
  const report = reports.find((one) => one.versionId === versionId) ?? reports[0]
  return (
    <div className={adminPageVariants({ measure: 'standard', density: 'compact' })}>
      <AppLink to="/admin/exams/$examId" params={{ examId }} className="flex min-h-11 w-fit items-center gap-1 rounded-md type-meta text-link">
        <ChevronLeftIcon aria-hidden="true" className="size-4" />
        <span className="truncate">{title === '' ? t('admin.exams.title') : title}</span>
      </AppLink>
      <header className="flex flex-col gap-1">
        <h1 className="text-balance type-title text-foreground">{t('admin.exams.report.open')}</h1>
        <p className="text-pretty type-meta text-muted-foreground">{t('admin.exams.report.description')}</p>
      </header>
      {status === 'loading' ? (
        <div role="status" aria-label={t('common.loading')} className="flex flex-col gap-4">
          <Skeleton className="h-11 w-2/3" />
          <Skeleton className="h-24" />
          <Skeleton className="h-64" />
        </div>
      ) : status === 'error' || status === 'offline' ? (
        <Alert variant={status === 'offline' ? 'default' : 'destructive'}>
          <AlertTitle>{t('admin.exams.report.failed')}</AlertTitle>
          <AlertAction>
            <Button variant="outline" size="sm" onClick={onRetry}>
              <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
              {t('common.retry')}
            </Button>
          </AlertAction>
        </Alert>
      ) : report === undefined ? (
        <p className="rounded-3xl border border-dashed border-border px-5 py-10 text-center text-pretty type-body text-muted-foreground">{t('admin.exams.report.empty')}</p>
      ) : (
        <>
          <ToggleGroup aria-label={t('exam.authoring.versionLabel')} value={[report.versionId]} onValueChange={(value: string[]) => value[0] !== undefined && onVersionChange(value[0])} className="flex-wrap">
            {reports.map((one) => (
              <ToggleGroupItem key={one.versionId} value={one.versionId}>
                {t('admin.exams.report.version', { version: one.version })} · {one.unpublishedAt === null ? t('admin.exams.report.live') : t('admin.exams.report.closed')}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <VersionReport examId={examId} report={report} hardOnly={hardOnly} onHardOnlyChange={onHardOnlyChange} />
        </>
      )}
    </div>
  )
}
