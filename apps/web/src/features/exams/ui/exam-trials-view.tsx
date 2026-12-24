import { ChevronRightIcon, InfoIcon, PlayIcon } from 'lucide-react'
import { useIntl } from 'react-intl'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { Spinner } from '@/components/ui/spinner'
import { useT } from '@/shared/hooks/use-t'
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { cn } from '@/shared/lib/utils'
import { AppLink, SectionSurface, StagePageShell } from '@/shared/ui'

import type { ExamLink } from '../hooks/use-exam-routes'
import type { StartChoice } from '../screens/exam-detail-model'

import { BACK_LINK, BackLinkContent, EXAM_ROW_LINK, ExamLoadError, ExamRowContent, ExamRows, ExamRowsSkeleton } from './exam-blocks'
import { ExamStartDialog, type ExamStartDialogProps } from './exam-start-dialogs'
import { durationText, scopeLine } from './use-exam-text'

export interface TrialItem {
  attemptId: string
  number: number
  mode: StartChoice['mode']
  skill: StartChoice['skill']
  running: boolean
  onDraft: boolean
  version: number
  startedAt: string
  durationMs: number | null
  score: { value: number; max: number } | null
  link: ExamLink
}

export interface ExamTrialsViewProps {
  status: 'loading' | 'error' | 'notFound' | 'ready'
  online: boolean
  onRetry: () => void
  title: string
  back: ExamLink
  listFailed: boolean
  trials: readonly TrialItem[]
  canStart: boolean
  onStartRequest: () => void
  starting: boolean
  startError: string | null
  startDialog: ExamStartDialogProps
}

export function ExamTrialsView(props: ExamTrialsViewProps) {
  const t = useT()
  const intl = useIntl()
  const heading = t('exam.trial.heading')
  const back = (
    <AppLink {...props.back} className={cn(BACK_LINK, 'motion-safe:transition-colors')}>
      <BackLinkContent label={props.title === '' ? heading : props.title} />
    </AppLink>
  )

  if (props.status !== 'ready') {
    return (
      <StagePageShell
        surface="stage"
        launchState={props.status === 'loading' ? 'loading' : 'error'}
        ariaBusy={props.status === 'loading' || undefined}
        tone="exam"
        bandClassName="px-4 pt-4 pb-6 md:px-10 md:pt-7 md:pb-8"
        band={
          <div className="flex flex-col gap-2">
            <div className="max-md:hidden">{back}</div>
            <h1 data-part="h1" aria-label={heading} className="type-title text-balance text-foreground">
              {glueLastWord(heading)}
            </h1>
          </div>
        }
        bodyClassName="gap-6 pt-6 md:pt-8"
      >
        {props.status === 'loading' ? (
          <SectionSurface className="p-5 md:p-6">
            <ExamRowsSkeleton rows={2} label={t('common.loading')} />
          </SectionSurface>
        ) : props.status === 'error' ? (
          <SectionSurface className="p-5 md:p-6">
            <ExamLoadError title="exam.detail.errorTitle" online={props.online} onRetry={props.onRetry} />
          </SectionSurface>
        ) : (
          <SectionSurface density="flush" className="px-0 py-6 max-sm:border-0 max-sm:bg-transparent max-sm:shadow-none sm:p-6 md:p-10">
            <Empty className="p-0 text-wrap md:p-0">
              <EmptyHeader>
                <EmptyTitle>{t('exam.detail.notFoundTitle')}</EmptyTitle>
                <EmptyDescription>{t('exam.detail.notFoundBody')}</EmptyDescription>
              </EmptyHeader>
            </Empty>
          </SectionSurface>
        )}
      </StagePageShell>
    )
  }

  const countLabel = t('exam.trial.countPill', { count: props.trials.length })

  return (
    <StagePageShell
      surface="stage"
      launchState={props.status}
      tone="exam"
      bandClassName="px-4 pt-4 pb-6 md:px-10 md:pt-7 md:pb-8"
      band={
        <>
          <div className="max-md:hidden">{back}</div>
          <div className="mt-2 flex flex-col gap-4 md:flex-row md:items-end md:justify-between md:gap-6">
            <div className="flex min-w-0 max-w-3xl flex-1 flex-col gap-2">
              <h1 data-part="h1" aria-label={heading} className="type-title text-balance text-foreground">
                {glueLastWord(heading)}
              </h1>
              <p data-part="lead" className="text-pretty type-lead text-muted-foreground">
                {t('exam.trial.lead')}
              </p>
              <span className="inline-flex w-fit items-center rounded-full border border-border bg-card px-3 py-1 type-meta tabular-nums text-foreground">
                {countLabel}
              </span>
            </div>
            {props.canStart ? (
              <Button size="lg" onClick={props.onStartRequest} disabled={props.starting} className="shrink-0 max-md:w-full">
                {props.starting ? <Spinner data-icon="inline-start" /> : <PlayIcon data-icon="inline-start" aria-hidden="true" />}
                {t('exam.trial.new')}
              </Button>
            ) : null}
          </div>
        </>
      }
      bodyClassName="gap-6 pt-6 md:pt-8"
    >
      {props.canStart ? null : (
        <Alert>
          <InfoIcon aria-hidden="true" />
          <AlertDescription>{t('exam.trial.empty')}</AlertDescription>
        </Alert>
      )}
      {props.startError === null ? null : (
        <Alert variant="destructive">
          <AlertDescription>{props.startError}</AlertDescription>
        </Alert>
      )}
      {props.listFailed ? (
        <SectionSurface className="p-5 md:p-6">
          <ExamLoadError title="exam.trial.listFailed" online={props.online} onRetry={props.onRetry} />
        </SectionSurface>
      ) : (
        <SectionSurface as="section" aria-labelledby="exam-trials-history" className="flex flex-col gap-4 p-5 md:p-6">
          <div className="flex items-center justify-between gap-3 border-b border-border pb-4">
            <h2 id="exam-trials-history" className="type-heading text-foreground">
              {t('exam.trial.historyHeading')}
            </h2>
            <span className="shrink-0 type-meta tabular-nums text-muted-foreground">{countLabel}</span>
          </div>
          {props.trials.length === 0 ? (
            <Empty className="p-0 text-wrap md:p-0">
              <EmptyHeader>
                <EmptyTitle>{t('exam.trial.none')}</EmptyTitle>
              </EmptyHeader>
            </Empty>
          ) : (
            <ExamRows aria-label={t('exam.trial.list')} className="border-y-0">
              {props.trials.map((trial) => {
                const when = intl.formatDate(trial.startedAt, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(/ /g, '\u00a0')
                const meta = [scopeLine(t, trial.mode, trial.skill), when, trial.durationMs === null ? null : durationText(t, trial.durationMs)].filter((part) => part !== null).join(', ')
                return (
                  <li key={trial.attemptId} className="min-w-0">
                    <AppLink {...trial.link} className={cn(EXAM_ROW_LINK, 'motion-safe:transition-colors hover:bg-accent/40')}>
                      <ExamRowContent
                        title={t('exam.trial.row', { n: trial.number })}
                        meta={meta}
                        trailing={
                          <>
                            <Badge variant="secondary">{trial.onDraft ? t('exam.trial.draftTag') : t('exam.trial.versionTag', { version: trial.version })}</Badge>
                            {trial.score === null ? null : <span className="whitespace-nowrap type-item text-foreground tabular-nums">{t('exam.row.score', { score: trial.score.value, max: trial.score.max })}</span>}
                            <span className="inline-flex items-center gap-1 type-label text-link">
                              {trial.running ? t('exam.attempt.resume') : t('exam.trial.reviewLink')}
                              <ChevronRightIcon aria-hidden="true" className="size-4" />
                            </span>
                          </>
                        }
                      />
                    </AppLink>
                  </li>
                )
              })}
            </ExamRows>
          )}
        </SectionSurface>
      )}
      <Alert>
        <InfoIcon aria-hidden="true" />
        <AlertDescription>{t('exam.trial.description')}</AlertDescription>
      </Alert>
      <ExamStartDialog {...props.startDialog} />
    </StagePageShell>
  )
}
