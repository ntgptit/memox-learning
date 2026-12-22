import { CheckCircle2Icon, ChevronLeftIcon, ChevronRightIcon, DownloadIcon, RotateCcwIcon, SparklesIcon } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Progress } from '@/components/ui/progress'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useT } from '@/shared/hooks/use-t'
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { clampPercent } from '@/shared/lib/percent'
import { cn } from '@/shared/lib/utils'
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

import { hasAnswer, type AnswerValue, type Skill } from '../domain/exam-model'
import { sprintStepKey, type MicroSprintStep, type MicroSprintSummary, type SprintAnswer } from '../domain/micro-sprint'
import { MISTAKE_MAX_BOX } from '../domain/mistake-srs'

import { ExamAudio } from './exam-audio'
import { ExamLoadError, ExamRowsSkeleton } from './exam-blocks'
import { ExamAnswers, ExamGroupBlock, ExamQuestionHead, ExamSolution } from './exam-question'
import { usePageTopOnChange } from './use-question-scroll'

type SkillTab = 'all' | Skill

export interface ExamSprintViewProps {
  status: 'loading' | 'error' | 'empty' | 'ready'
  online: boolean
  onRetry: () => void
  targetMissing?: boolean
  targetExamId?: string | null
  customTitle?: string | null
  skillLocked?: boolean
  skill: Skill | null
  onSkillChange: (skill: Skill | null) => void
  steps: readonly MicroSprintStep[]
  index: number
  current: MicroSprintStep | null
  answers: Readonly<Record<string, SprintAnswer>>
  summary: MicroSprintSummary
  mistakeBoxes?: Readonly<Record<string, number>>
  mediaUrls: Readonly<Record<string, string>>
  audio: { mediaId: string; src: string | undefined; startSeconds: number | undefined; rate: number; unavailable?: boolean; onRetry?: () => void } | null
  onGoTo: (index: number) => void
  onSelect: (value: AnswerValue) => void
  onCheck: () => boolean | null
  onReload: () => void
}

export function ExamSprintView(props: ExamSprintViewProps) {
  const t = useT()
  const reduced = useReducedMotion()
  const [finished, setFinished] = useState(false)
  const [prevSkill, setPrevSkill] = useState(props.skill)
  if (prevSkill !== props.skill) {
    setPrevSkill(props.skill)
    setFinished(false)
  }

  const { status, summary, current } = props
  const tabValue: SkillTab = props.skill ?? 'all'
  const progress = summary.total === 0 ? 0 : clampPercent(Math.round((summary.answered / summary.total) * 100))
  const allChecked = summary.total > 0 && summary.answered === summary.total
  const complete = allChecked && finished
  const stepKey = current === null ? '' : sprintStepKey(current)
  usePageTopOnChange(current === null ? null : stepKey)
  const activeAnswer = current === null ? undefined : props.answers[stepKey]
  const canCheck = activeAnswer !== undefined && hasAnswer(activeAnswer.value)
  const isLast = props.index >= props.steps.length - 1
  const currentBox = current?.mistakeId == null ? 1 : (props.mistakeBoxes?.[current.mistakeId] ?? 1)
  const promotedBox = Math.min(MISTAKE_MAX_BOX, Math.max(2, currentBox))

  const hasMobileBarContext = current !== null || props.customTitle != null || (status === 'ready' && summary.total > 0)
  const topBar = (
    <>
      <StickyBar className={cn('top-13 border-border/80 bg-background/92 backdrop-blur-md md:top-16', !hasMobileBarContext && 'max-md:sr-only')}>
        <div className="mx-auto flex w-full max-w-180 items-center gap-3 px-4 py-2 md:px-6 md:py-3">
          <AppLink to="/exams" aria-label={t('exam.sprint.back')} className={cn(buttonVariants({ variant: 'quiet', size: 'icon' }), 'max-md:hidden')}>
            <ChevronLeftIcon aria-hidden="true" />
          </AppLink>
          <div className="flex min-w-0 flex-1 flex-col">
            {props.customTitle != null ? (
              <h1 data-free-name="" className="truncate type-item text-foreground">{props.customTitle}</h1>
            ) : (
              <h1 className="truncate type-item text-foreground max-md:sr-only">{t('exam.sprint.title')}</h1>
            )}
            {current === null ? null : (
              <span data-free-name="" className="truncate type-meta text-muted-foreground">{current.examTitle}</span>
            )}
          </div>
          {status === 'ready' && summary.total > 0 ? (
            <Badge variant="accent" className="shrink-0 tabular-nums">
              {t('exam.sprint.progress', { current: props.index + 1, total: summary.total })}
            </Badge>
          ) : null}
        </div>
        {status === 'ready' && summary.total > 0 ? (
          <Progress value={progress} size="xs" aria-label={t('exam.sprint.progress', { current: props.index + 1, total: Math.max(1, summary.total) })} className="w-full" />
        ) : null}
      </StickyBar>
      {status === 'loading' || status === 'error' || props.skillLocked ? null : (
        <div data-filter-bar="" className="border-b border-border bg-surface-raised">
          <div className="mx-auto w-full max-w-180 scrollbar-none overflow-x-auto px-4 py-3 md:px-6">
            <Tabs
              value={tabValue}
              onValueChange={(value: SkillTab) => {
                setFinished(false)
                props.onSkillChange(value === 'all' ? null : value)
              }}
              className="w-full sm:w-80"
            >
              <TabsList aria-label={t('exam.sprint.skillLabel')} className="grid w-max min-w-full grid-flow-col auto-cols-fr">
                <TabsTrigger value="all">{t('exam.chip.all')}</TabsTrigger>
                <TabsTrigger value="listening">{t('exam.skill.listening')}</TabsTrigger>
                <TabsTrigger value="reading">{t('exam.skill.reading')}</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        </div>
      )}
    </>
  )

  if (status === 'loading' || status === 'error') {
    return (
      <FocusPageShell slot="exam-sprint-shell" width="narrow" topBar={topBar} mainClassName="gap-6 pt-6 md:pt-8">
        <SectionSurface className="p-5 md:p-6">
          {status === 'error' ? (
            <ExamLoadError title="exam.sprint.errorTitle" online={props.online} onRetry={props.onRetry} />
          ) : (
            <ExamRowsSkeleton rows={4} label={t('common.loading')} />
          )}
        </SectionSurface>
      </FocusPageShell>
    )
  }

  const showActiveFooter = status === 'ready' && summary.total > 0 && !complete && current !== null

  return (
    <FocusPageShell
      slot="exam-sprint-shell"
      width="narrow"
      topBar={topBar}
      mainClassName="gap-6 pt-6 pb-8 md:pt-8 md:pb-10"
      bottomBar={
        showActiveFooter ? (
          <footer className="sticky bottom-0 border-t border-border/80 bg-background/92 backdrop-blur-md pb-safe">
            <div className="mx-auto flex w-full max-w-180 items-center justify-between gap-3 px-4 py-3 md:px-6">
              <Button
                variant="outline"
                size="lg"
                aria-label={t('exam.attempt.previous')}
                disabled={props.index === 0}
                onClick={() => props.onGoTo(props.index - 1)}
              >
                <ChevronLeftIcon data-icon="inline-start" aria-hidden="true" />
                <span className="max-sm:sr-only">{t('exam.attempt.previous')}</span>
              </Button>
              {activeAnswer?.checked !== true ? (
                <Button size="lg" disabled={!canCheck} onClick={() => props.onCheck()}>
                  {t('exam.attempt.check')}
                </Button>
              ) : isLast ? (
                <Button size="lg" onClick={() => setFinished(true)}>
                  {t('exam.sprint.finish')}
                </Button>
              ) : (
                <Button size="lg" onClick={() => props.onGoTo(props.index + 1)}>
                  {t('exam.attempt.next')}
                  <ChevronRightIcon data-icon="inline-end" aria-hidden="true" />
                </Button>
              )}
            </div>
          </footer>
        ) : undefined
      }
    >
      {status === 'empty' || summary.total === 0 ? (
        <SectionSurface className="p-6 md:p-10">
          <Empty>
            <EmptyHeader>
              <EmptyMedia>
                {props.targetMissing ? (
                  <span className="grid size-14 place-items-center rounded-2xl bg-pillar-exam text-pillar-exam-foreground">
                    <DownloadIcon aria-hidden="true" className="size-6" />
                  </span>
                ) : (
                  <CoverIllustration illustrationKey={EMPTY_STATE_ILLUSTRATION['ST-C-REVIEW-EMPTY']} seed="ST-C-EXAM-SPRINT-EMPTY" className="size-24" />
                )}
              </EmptyMedia>
              <EmptyTitle>{t(props.targetMissing ? 'exam.sprint.targetMissingTitle' : 'exam.sprint.emptyTitle')}</EmptyTitle>
              <EmptyDescription>{glueLastWord(t(props.targetMissing ? 'exam.sprint.targetMissingBody' : 'exam.sprint.emptyBody'))}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <ActionGroup>
                {props.targetMissing && props.targetExamId != null ? (
                  <AppLink to="/exams/$examId" params={{ examId: props.targetExamId }} className={buttonVariants({ variant: 'default' })}>
                    <DownloadIcon data-icon="inline-start" aria-hidden="true" />
                    {t('exam.sprint.downloadTargetCta')}
                  </AppLink>
                ) : null}
                {props.targetMissing ? (
                  <AppLink to="/exams/sprint" search={{}} className={buttonVariants({ variant: 'outline' })}>
                    {t('exam.sprint.startGeneralCta')}
                  </AppLink>
                ) : (
                  <AppLink to="/exams" className={buttonVariants({ variant: 'outline' })}>
                    {t('exam.sprint.back')}
                  </AppLink>
                )}
              </ActionGroup>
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
          className={sectionSurfaceClassName({ radius: 'lg', className: 'flex flex-col items-center gap-5 p-6 text-center md:p-10' })}
        >
          <span aria-hidden="true" className="grid size-16 place-items-center rounded-full bg-success-muted text-success">
            <CheckCircle2Icon className="size-8" />
          </span>
          <div className="flex flex-col gap-2">
            <h2 className="text-balance type-title text-foreground">{t('exam.sprint.completeTitle')}</h2>
            <p className="type-body text-muted-foreground">
              {glueLastWord(t('exam.sprint.completeBody', { correct: summary.correct, total: summary.total, percent: summary.accuracyPercent }))}
            </p>
            {summary.mistakesReviewed > 0 ? (
              <p className="type-label text-link">
                {t('exam.sprint.completeMistakes', { reviewed: summary.mistakesReviewed, correct: summary.mistakesCorrect })}
              </p>
            ) : null}
          </div>
          <ActionGroup>
            <Button
              size="lg"
              onClick={() => {
                setFinished(false)
                props.onReload()
              }}
            >
              <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
              {t('exam.sprint.another')}
            </Button>
            <AppLink to="/exams" className={buttonVariants({ variant: 'outline', size: 'lg' })}>
              {t('exam.sprint.back')}
            </AppLink>
          </ActionGroup>
        </motion.section>
      ) : current === null ? null : (
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={stepKey}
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
                playVariant="secondary"
                autoplay={false}
                allowScrub
                allowLoop
                unavailable={props.audio.unavailable}
                onRetry={props.audio.onRetry}
              />
            )}
            <SectionSurface radius="lg" className="flex min-w-0 flex-col gap-5 p-4 sm:p-5 md:p-7">
              {current.mistakeId !== null ? (
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={activeAnswer?.checked && activeAnswer.correct === true ? 'success' : 'accent'}>
                    <SparklesIcon aria-hidden="true" />
                    {activeAnswer?.checked && activeAnswer.correct === true
                      ? t('exam.sprint.vaultBoxUp', { box: promotedBox })
                      : t('exam.sprint.fromVault')}
                  </Badge>
                  {activeAnswer?.checked && activeAnswer.correct === false ? (
                    <span className="type-meta text-muted-foreground">{t('exam.sprint.vaultRelapse')}</span>
                  ) : null}
                  {activeAnswer?.checked === true ? (
                    <Badge variant="secondary" role="status">
                      {t('exam.sprint.vaultSaved')}
                    </Badge>
                  ) : null}
                </div>
              ) : null}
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
                  initial={reduced ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: reduced ? 0 : 0.2 }}
                >
                  <ExamSolution explanation={current.explanation} transcript={current.transcript} note={null} />
                </motion.div>
              ) : null}
            </SectionSurface>
          </motion.div>
        </AnimatePresence>
      )}
    </FocusPageShell>
  )
}
