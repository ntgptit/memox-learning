import { CheckIcon, ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon, CircleAlertIcon } from 'lucide-react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button, buttonVariants } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useT } from '@/shared/hooks/use-t'
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { cn } from '@/shared/lib/utils'
import { AppLink } from '@/shared/ui'

import type { QuestionStep, RightAnswer } from '../domain/exam-model'
import type { ExamLink } from '../hooks/use-exam-routes'

import { ExamAuthoringStage } from './exam-authoring-stage'
import { BACK_LINK, BackLinkContent, EXAM_BENTO_CARD, EXAM_PAGE_SHELL, ExamLoadError } from './exam-blocks'
import { ExamAnswers, ExamGroupBlock, ExamQuestionHead, ExamSolution } from './exam-question'
import type { CheckLine } from './use-check-lines'

export interface AuthoringReviewViewProps {
  status: 'loading' | 'error' | 'notFound' | 'ready'
  online: boolean
  onRetry: () => void
  title: string
  back: ExamLink
  lead: string
  heading?: string
  versions: readonly { id: string | null; label: string }[]
  version: string | null
  onVersionChange: (versionId: string | null) => void
  versionBanner: string | null
  step: QuestionStep | null
  right: RightAnswer | null
  explanation: string
  index: number
  total: number
  numbers: readonly number[]
  onMove: (delta: number) => void
  mediaUrls: Readonly<Record<string, string>>
  mediaFailed: boolean
  checks: readonly CheckLine[]
  ready: boolean
}

const DRAFT = 'draft'

export function AuthoringReviewView(props: AuthoringReviewViewProps) {
  const t = useT()
  const heading = props.heading ?? t('exam.authoring.reviewTitle')
  const back = (
    <AppLink {...props.back} className={cn(BACK_LINK, 'motion-safe:transition-colors')}>
      <BackLinkContent label={props.title === '' ? t('exam.authoring.backToEdit') : props.title} />
    </AppLink>
  )
  if (props.status !== 'ready') {
    return (
      <div className={EXAM_PAGE_SHELL}>
        <ExamAuthoringStage part="band">
          <div className="flex flex-col gap-2">
            <div className="max-md:hidden">{back}</div>
            <h1 data-part="h1" aria-label={heading} className="type-title text-balance text-foreground">
              {glueLastWord(heading)}
            </h1>
          </div>
        </ExamAuthoringStage>
        <div className="mx-auto flex w-full max-w-312 flex-col gap-6 px-4 pt-6 md:px-6 md:pt-8">
          {props.status === 'loading' ? (
            <div aria-busy="true" className={cn(EXAM_BENTO_CARD, 'flex flex-col gap-4')}>
              <p role="status" className="sr-only type-meta">
                {t('common.loading')}
              </p>
              <Skeleton className="h-8 w-2/3" />
              <Skeleton className="h-64 w-full" />
            </div>
          ) : props.status === 'error' ? (
            <ExamLoadError title="admin.content.loadFailed" online={props.online} onRetry={props.onRetry} />
          ) : (
            <div className={EXAM_BENTO_CARD}>
              <Empty>
                <EmptyHeader>
                  <EmptyTitle>{t('exam.detail.notFoundTitle')}</EmptyTitle>
                  <EmptyDescription>{t('exam.detail.notFoundBody')}</EmptyDescription>
                </EmptyHeader>
              </Empty>
            </div>
          )}
        </div>
      </div>
    )
  }

  const { step } = props
  const choices = props.numbers.map((number, index) => ({ value: String(index), label: t('exam.result.questionNumber', { number }) }))
  const hasVersionTray = props.versions.length >= 2 || props.versionBanner !== null
  const versionTray = hasVersionTray ? (
    <div className="flex flex-col gap-3 rounded-4xl border border-border bg-surface-raised p-4 shadow-popover-elevated md:p-5">
      {props.versions.length < 2 ? null : (
        <ToggleGroup
          data-filter-bar=""
          aria-label={t('exam.authoring.versionLabel')}
          value={[props.version ?? DRAFT]}
          onValueChange={(value: string[]) => value[0] !== undefined && props.onVersionChange(value[0] === DRAFT ? null : value[0])}
          className="flex-wrap"
        >
          {props.versions.map((version) => (
            <ToggleGroupItem key={version.id ?? DRAFT} value={version.id ?? DRAFT}>
              {version.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      )}
      {props.versionBanner === null ? null : (
        <p className={cn('type-meta text-muted-foreground', props.versions.length >= 2 && 'border-t border-border pt-3')}>
          {props.versionBanner}
        </p>
      )}
    </div>
  ) : null

  const positionLabel = step === null ? '' : t('exam.authoring.position', { number: step.question.number, position: props.index + 1, total: props.total })

  return (
    <div className={EXAM_PAGE_SHELL}>
      <ExamAuthoringStage part="band" tray={versionTray}>
        <div className="flex max-w-3xl flex-col gap-2">
          <div className="max-md:hidden">{back}</div>
          <h1
            data-part="h1"
            aria-label={heading}
            className={cn('type-title text-balance text-foreground', props.heading === undefined && 'max-md:sr-only')}
          >
            {glueLastWord(heading)}
          </h1>
          <p data-part="lead" className="text-pretty type-lead text-muted-foreground">
            {props.lead}
          </p>
        </div>
      </ExamAuthoringStage>
      <div className="mx-auto flex w-full max-w-312 flex-col gap-6 px-4 pt-6 md:px-6 md:pt-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-6 xl:gap-8">
          <div className="flex min-w-0 flex-1 flex-col gap-6">
            {props.mediaFailed ? (
              <Alert variant="destructive">
                <AlertDescription>{t('exam.authoring.mediaFailed')}</AlertDescription>
              </Alert>
            ) : null}
            {step === null ? (
              <div className={EXAM_BENTO_CARD}>
                <p className="type-body text-muted-foreground">{t('exam.authoring.emptyReview')}</p>
              </div>
            ) : (
              <>
                <div className="overflow-hidden rounded-4xl border border-border bg-surface-raised shadow-card-rest">
                  <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3 md:px-6">
                    <Button variant="outline" size="sm" className="lg:max-xl:px-2" aria-label={t('exam.review.previous')} onClick={() => props.onMove(-1)} disabled={props.index === 0}>
                      <ChevronLeftIcon data-icon="inline-start" aria-hidden="true" />
                      <span className="max-sm:sr-only type-meta">{t('exam.review.previous')}</span>
                    </Button>
                    <DropdownMenu>
                      <DropdownMenuTrigger render={<Button variant="outline" size="sm" className="lg:max-xl:px-2" />}>
                        <span className="sr-only type-meta">{t('exam.authoring.jump')}</span>
                        {props.numbers[0] === 1 ? t('exam.attempt.questionOf', { number: step.question.number, total: props.total }) : t('exam.result.questionNumber', { number: step.question.number })}
                        <ChevronDownIcon data-icon="inline-end" aria-hidden="true" />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="center">
                        <DropdownMenuRadioGroup value={String(props.index)} onValueChange={(value: string) => props.onMove(Number(value) - props.index)}>
                          {choices.map((choice) => (
                            <DropdownMenuRadioItem closeOnClick className="min-h-11" key={choice.value} value={choice.value}>
                              {choice.label}
                            </DropdownMenuRadioItem>
                          ))}
                        </DropdownMenuRadioGroup>
                      </DropdownMenuContent>
                    </DropdownMenu>
                    <Button variant="outline" size="sm" className="lg:max-xl:px-2" aria-label={t('exam.review.next')} onClick={() => props.onMove(1)} disabled={props.index >= props.total - 1}>
                      <span className="max-sm:sr-only type-meta">{t('exam.review.next')}</span>
                      <ChevronRightIcon data-icon="inline-end" aria-hidden="true" />
                    </Button>
                  </div>
                  <section aria-label={positionLabel} className="flex flex-col gap-5 p-5 md:p-6">
                    <h2 className="sr-only type-meta">{positionLabel}</h2>
                    <ExamGroupBlock group={step.group} mediaUrls={props.mediaUrls} />
                    <ExamQuestionHead step={step} mediaUrls={props.mediaUrls} />
                    <ExamAnswers step={step} mediaUrls={props.mediaUrls} answer={null} locked right={props.right} />
                    {props.right === null ? <p className="type-label text-destructive">{t('exam.authoring.noAnswer')}</p> : null}
                  </section>
                </div>
                <ExamSolution explanation={props.explanation} transcript="" note={null} />
              </>
            )}
          </div>
          <aside aria-labelledby="authoring-checks" className="flex min-w-0 shrink-0 flex-col gap-4 rounded-4xl border border-border bg-surface-raised p-5 shadow-card-rest lg:sticky lg:top-20 lg:w-80 xl:w-88">
            <h2 id="authoring-checks" className="flex items-center gap-2 type-heading text-foreground">
              {props.ready ? <CheckIcon aria-hidden="true" className="size-5 shrink-0 text-success" /> : <CircleAlertIcon aria-hidden="true" className="size-5 shrink-0 text-pillar-award-foreground" />}
              {t(props.ready ? 'exam.authoring.checked' : props.version === null ? 'exam.authoring.checks' : 'exam.authoring.draftChecks')}
            </h2>
            <ul data-review-checks="" className="flex flex-col divide-y divide-border border-y border-border lg:max-h-144 lg:overflow-y-auto">
              {props.ready ? <li className="py-3 type-meta text-foreground">{t('exam.authoring.ready')}</li> : null}
              {props.checks.map((line) => (
                <li key={line.key} className="type-meta">
                  {line.targets ? (
                    <div className="flex flex-col gap-2 py-3">
                      <span className="type-label text-foreground">{line.text}</span>
                      <div className="grid grid-cols-2 gap-x-3 gap-y-1">
                        {line.targets.map((target) => (
                          <AppLink key={target.hash} {...props.back} hash={target.hash} className="flex min-h-11 items-center justify-between gap-1 rounded-2xl px-2 whitespace-nowrap text-link motion-safe:transition-colors hover:bg-accent">
                            {target.label}
                            <ChevronRightIcon className="size-4 shrink-0" aria-hidden="true" />
                          </AppLink>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <AppLink {...props.back} hash={line.hash} className="flex min-h-11 items-center justify-between gap-2 py-3 text-foreground motion-safe:transition-colors hover:text-link">
                      {line.text}
                      <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    </AppLink>
                  )}
                </li>
              ))}
            </ul>
            <AppLink {...props.back} className={buttonVariants({ className: 'w-fit self-end' })}>
              {t('exam.authoring.backToEdit')}
            </AppLink>
          </aside>
        </div>
      </div>
    </div>
  )
}
