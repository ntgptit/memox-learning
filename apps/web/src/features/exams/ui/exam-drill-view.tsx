import { CheckCircle2Icon, ChevronLeftIcon, ChevronRightIcon, RotateCcwIcon } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Progress } from '@/components/ui/progress'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { MessageId } from '@/l10n/messages'
import { useT } from '@/shared/hooks/use-t'
import { clampPercent } from '@/shared/lib/percent'
import {
  ActionGroup,
  AppLink,
  CoverIllustration,
  EMPTY_STATE_ILLUSTRATION,
  FocusPageShell,
  SectionSurface,
  StickyBar,
  sectionSurfaceClassName,
} from '@/shared/ui'

import { hasAnswer, type AnswerValue } from '../domain/exam-model'
import { WRONG_DRILL_SCOPES, type DrillAnswer, type WrongDrillScope, type WrongDrillStep, type WrongDrillSummary } from '../domain/wrong-drill'
import type { ExamLink } from '../hooks/use-exam-routes'

import { ExamAudio } from './exam-audio'
import { ExamLoadError, ExamRowsSkeleton } from './exam-blocks'
import { ExamAnswers, ExamGroupBlock, ExamQuestionHead, ExamSolution } from './exam-question'
import { usePageTopOnChange } from './use-question-scroll'

const SCOPE_LABEL: Readonly<Record<WrongDrillScope, MessageId>> = {
  wrong: 'exam.drill.scope.wrong',
  wrong_and_unanswered: 'exam.drill.scope.wrongAndUnanswered',
  bookmarked: 'exam.drill.scope.bookmarked',
}

export interface ExamDrillViewProps {
  status: 'loading' | 'error' | 'ready'
  online: boolean
  onRetry: () => void
  title: string
  toResult: ExamLink
  scope: WrongDrillScope
  onScopeChange: (scope: WrongDrillScope) => void
  steps: readonly WrongDrillStep[]
  index: number
  current: WrongDrillStep | null
  answers: Readonly<Record<string, DrillAnswer>>
  summary: WrongDrillSummary
  mediaUrls: Readonly<Record<string, string>>
  audio: { mediaId: string; src: string | undefined; startSeconds: number | undefined; rate: number; unavailable?: boolean; onRetry?: () => void } | null
  onGoTo: (index: number) => void
  onSelect: (value: AnswerValue) => void
  onCheck: () => boolean | null
  onReset: () => void
}

export function ExamDrillView(props: ExamDrillViewProps) {
  const t = useT()
  const reduced = useReducedMotion()
  const [finished, setFinished] = useState(false)
  const [prevScope, setPrevScope] = useState(props.scope)
  if (prevScope !== props.scope) {
    setPrevScope(props.scope)
    setFinished(false)
  }
  const { status, summary, current } = props
  usePageTopOnChange(current?.step.question.ref ?? null)

  if (status !== 'ready') {
    return (
      <FocusPageShell slot="exam-drill-shell" width="narrow" mainPart="focusmain" mainClassName="gap-6">
        <SectionSurface className="p-5 md:p-6">
          {status === 'error' ? (
            <ExamLoadError title="exam.result.errorTitle" online={props.online} onRetry={props.onRetry} />
          ) : (
            <ExamRowsSkeleton rows={4} label={t('common.loading')} />
          )}
        </SectionSurface>
      </FocusPageShell>
    )
  }

  const progress = summary.total === 0 ? 0 : clampPercent(Math.round((summary.conquered / summary.total) * 100))
  const allChecked = summary.total > 0 && summary.answered === summary.total
  const complete = allChecked && finished
  const activeAnswer = current === null ? undefined : props.answers[current.step.question.ref]
  const canCheck = activeAnswer !== undefined && hasAnswer(activeAnswer.value)

  return (
    <FocusPageShell
      slot="exam-drill-shell"
      width="narrow"
      mainPart="focusmain"
      mainClassName="gap-6 pt-6 pb-8 md:pt-8 md:pb-10"
      topBar={
        <>
          <StickyBar className="border-border/80 bg-background/92 backdrop-blur-md">
            <div className="mx-auto flex w-full max-w-180 items-center gap-3 px-4 py-3 md:px-6">
              <AppLink {...props.toResult} aria-label={t('exam.drill.back')} className={buttonVariants({ variant: 'quiet', size: 'icon' })}>
                <ChevronLeftIcon aria-hidden="true" />
              </AppLink>
              <div className="flex min-w-0 flex-1 flex-col">
                <h1 className="truncate type-item text-foreground">{t('exam.drill.title')}</h1>
                {props.title === '' ? null : <span data-free-name="" className="truncate type-meta text-muted-foreground">{props.title}</span>}
              </div>
              {summary.total > 0 ? (
                <Badge variant="accent" className="shrink-0 tabular-nums">
                  {t('exam.drill.progress', { conquered: summary.conquered, total: summary.total })}
                </Badge>
              ) : null}
            </div>
            <Progress value={progress} size="xs" aria-label={t('exam.drill.progress', { conquered: summary.conquered, total: summary.total })} className="w-full" />
          </StickyBar>
          <div data-filter-bar="" className="border-b border-border bg-surface-raised">
            <div className="mx-auto w-full max-w-180 scrollbar-none overflow-x-auto px-4 py-3 md:px-6">
              <Tabs value={props.scope} onValueChange={(value: WrongDrillScope) => props.onScopeChange(value)}>
                <TabsList aria-label={t('exam.drill.title')}>
                  {WRONG_DRILL_SCOPES.map((item) => (
                    <TabsTrigger key={item} value={item}>
                      {t(SCOPE_LABEL[item])}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
            </div>
          </div>
        </>
      }
      bottomBar={
        summary.total > 0 && !complete ? (
          <footer className="sticky bottom-0 border-t border-border/80 bg-background/92 backdrop-blur-md pb-safe">
            <div className="mx-auto flex w-full max-w-180 items-center justify-between gap-3 px-4 py-3 md:px-6">
              <Button variant="outline" aria-label={t('exam.attempt.previous')} disabled={props.index === 0} onClick={() => props.onGoTo(props.index - 1)}>
                <ChevronLeftIcon data-icon="inline-start" aria-hidden="true" />
                <span className="max-sm:sr-only">{t('exam.attempt.previous')}</span>
              </Button>
              <span className="whitespace-nowrap type-label text-foreground tabular-nums">
                {t('exam.review.position', { position: props.index + 1, total: props.steps.length })}
              </span>
              <Button variant="outline" aria-label={t('exam.attempt.next')} disabled={props.index >= props.steps.length - 1} onClick={() => props.onGoTo(props.index + 1)}>
                <span className="max-sm:sr-only">{t('exam.attempt.next')}</span>
                <ChevronRightIcon data-icon="inline-end" aria-hidden="true" />
              </Button>
            </div>
          </footer>
        ) : undefined
      }
    >
      {summary.total === 0 ? (
        <SectionSurface className="p-6 md:p-10">
          <Empty>
            <EmptyHeader>
              <EmptyMedia>
                <CoverIllustration illustrationKey={EMPTY_STATE_ILLUSTRATION['ST-C-REVIEW-EMPTY']} seed="SCR-C-EXAM-DRILL-EMPTY" className="size-24" />
              </EmptyMedia>
              <EmptyTitle>{t('exam.drill.emptyTitle')}</EmptyTitle>
              <EmptyDescription>{t('exam.drill.emptyBody')}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <AppLink {...props.toResult} className={buttonVariants({ variant: 'outline' })}>
                {t('exam.drill.back')}
              </AppLink>
            </EmptyContent>
          </Empty>
        </SectionSurface>
      ) : complete ? (
        <motion.section
          data-slot="section-surface"
          data-surface="raised"
          initial={reduced ? false : { opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: reduced ? 0 : 0.28, ease: 'easeOut' }}
          className={sectionSurfaceClassName({ radius: 'lg', className: 'flex flex-col items-center gap-5 p-6 text-center md:p-8' })}
        >
          <span aria-hidden="true" className="grid size-16 place-items-center rounded-full bg-success-muted text-success">
            <CheckCircle2Icon className="size-8" />
          </span>
          <div className="flex flex-col gap-2">
            <h2 className="type-title text-foreground">{t('exam.drill.completeTitle')}</h2>
            <p className="type-body text-muted-foreground">
              {t('exam.drill.completeBody', { conquered: summary.conquered, total: summary.total, percent: summary.accuracyPercent })}
            </p>
          </div>
          <ActionGroup>
            <Button
              size="lg"
              onClick={() => {
                setFinished(false)
                props.onReset()
              }}
            >
              <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
              {t('exam.drill.restart')}
            </Button>
            <AppLink {...props.toResult} className={buttonVariants({ variant: 'outline', size: 'lg' })}>
              {t('exam.drill.back')}
            </AppLink>
          </ActionGroup>
        </motion.section>
      ) : current === null ? null : (
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={current.step.question.ref}
            initial={reduced ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? undefined : { opacity: 0, y: -4 }}
            transition={{ duration: reduced ? 0 : 0.16 }}
            className="flex min-w-0 flex-col gap-5"
          >
            {props.audio === null ? null : (
              <ExamAudio
                key={`${props.audio.mediaId}:${props.audio.startSeconds ?? 0}`}
                src={props.audio.src}
                startSeconds={props.audio.startSeconds}
                rate={props.audio.rate}
                autoplay={false}
                allowScrub
                allowLoop
                unavailable={props.audio.unavailable}
                onRetry={props.audio.onRetry}
              />
            )}
            <SectionSurface radius="lg" className="flex min-w-0 flex-col gap-5 p-4 sm:p-5 md:p-7">
              <ExamGroupBlock group={current.step.group} mediaUrls={props.mediaUrls} />
              <ExamQuestionHead step={current.step} mediaUrls={props.mediaUrls} />
              <ExamAnswers
                step={current.step}
                mediaUrls={props.mediaUrls}
                answer={activeAnswer?.value ?? null}
                onAnswer={(value) => {
                  if (value !== null) props.onSelect(value)
                }}
                locked={activeAnswer?.checked === true}
                right={activeAnswer?.checked === true ? current.rightAnswer : null}
              />
              {activeAnswer?.checked === true ? (
                <motion.div
                  initial={reduced ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: reduced ? 0 : 0.2 }}
                  className="flex flex-col gap-4"
                  aria-live="polite"
                >
                  <p className={activeAnswer.correct === true ? 'type-item text-success' : 'type-item text-destructive'}>
                    {activeAnswer.correct === true ? t('exam.question.resultRight') : t('exam.question.resultWrong')}
                  </p>
                  <ExamSolution explanation={current.explanation} transcript={current.transcript} note={null} />
                  {allChecked ? (
                    <div className="flex justify-end">
                      <Button onClick={() => setFinished(true)}>{t('exam.drill.completeTitle')}</Button>
                    </div>
                  ) : null}
                </motion.div>
              ) : (
                <div className="flex justify-end">
                  <Button disabled={!canCheck} onClick={() => props.onCheck()}>
                    {t('exam.attempt.check')}
                  </Button>
                </div>
              )}
            </SectionSurface>
          </motion.div>
        </AnimatePresence>
      )}
    </FocusPageShell>
  )
}
