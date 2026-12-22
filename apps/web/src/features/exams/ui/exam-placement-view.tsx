import { CheckCircle2Icon, ChevronLeftIcon, ChevronRightIcon, CompassIcon, RotateCcwIcon, SparklesIcon } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Progress } from '@/components/ui/progress'
import { useT } from '@/shared/hooks/use-t'
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { clampPercent } from '@/shared/lib/percent'
import { cn } from '@/shared/lib/utils'
import {
  ActionGroup,
  AppLink,
  BentoGrid,
  CoverIllustration,
  EMPTY_STATE_ILLUSTRATION,
  FocusPageShell,
  SectionHeading,
  SectionSurface,
  StickyBar,
  sectionSurfaceClassName,
} from '@/shared/ui'

import { PLACEMENT_MAX_ITEMS, type PlacementItem, type PlacementReport } from '../domain/adaptive-placement'
import { reachedLevel } from '../domain/exam-grading'
import { hasAnswer, type AnswerValue } from '../domain/exam-model'
import type { ExamSkillGraph } from '../domain/skill-graph'
import type { PlacementAnswer, PlacementStatus } from '../hooks/use-adaptive-placement'

import { ExamAudio } from './exam-audio'
import { ExamLoadError, ExamRowsSkeleton } from './exam-blocks'
import { PlacementFormatSelector, StudyTaskLink, type PlacementFormatOption } from './exam-placement-parts'
import { ExamAnswers, ExamGroupBlock, ExamQuestionHead, ExamSolution } from './exam-question'
import { ExamSkillRadar } from './exam-skill-radar'
import { usePageTopOnChange } from './use-question-scroll'

export interface ExamPlacementViewProps {
  status: PlacementStatus
  online: boolean
  onRetry: () => void
  formats?: readonly PlacementFormatOption[]
  selectedFormatId?: string | null
  hasScale?: boolean
  onSelectFormat?: (formatId: string | null) => void
  poolSize: number
  answeredCount: number
  current: PlacementItem | null
  answer: PlacementAnswer
  report: PlacementReport | null
  skillGraph: ExamSkillGraph
  mediaUrls: Readonly<Record<string, string>>
  audio: { mediaId: string; src: string | undefined; startSeconds: number | undefined; rate: number; unavailable?: boolean; onRetry?: () => void } | null
  onSelect: (value: AnswerValue) => void
  onCheck: () => boolean | null
  onNext: () => void
  onFinish: () => void
  onRestart: () => void
}

export function ExamPlacementView(props: ExamPlacementViewProps) {
  const t = useT()
  const reduced = useReducedMotion()
  const [started, setStarted] = useState(false)

  const isComplete = props.status === 'complete' && props.report !== null
  usePageTopOnChange(isComplete ? 'report' : props.current === null ? null : `${props.current.versionId}:${props.current.ref}`)
  const shellWidth = isComplete ? 'standard' : 'narrow'
  const barMeasure = isComplete ? 'max-w-240' : 'max-w-180'
  const totalPlanned = Math.min(PLACEMENT_MAX_ITEMS, Math.max(1, props.poolSize))
  const currentNumber = Math.min(totalPlanned, props.answeredCount + (props.answer.checked ? 0 : 1))
  const progress = clampPercent(Math.round((props.answeredCount / totalPlanned) * 100))
  const canCheck = props.answer.value !== null && hasAnswer(props.answer.value)
  const isActiveRunner = started && props.status === 'running' && props.current !== null

  const isRunningHeader = started && props.status === 'running'
  const topBar = (
    <StickyBar className={cn('top-13 border-border/80 bg-background/92 backdrop-blur-md md:top-16', !isRunningHeader && 'max-md:sr-only')}>
      <div className={cn('mx-auto flex w-full items-center gap-3 px-4 py-2 md:px-6 md:py-3', barMeasure)}>
        <AppLink to="/exams" aria-label={t('exam.placement.back')} className={cn(buttonVariants({ variant: 'quiet', size: 'icon' }), 'max-md:hidden')}>
          <ChevronLeftIcon aria-hidden="true" />
        </AppLink>
        <div className="flex min-w-0 flex-1 flex-col">
          <h1 className="truncate type-item text-foreground max-md:sr-only">{t('exam.placement.title')}</h1>
        </div>
        {isRunningHeader ? (
          <Badge variant="accent" className="shrink-0 tabular-nums">
            {t('exam.placement.progress', { current: currentNumber, total: totalPlanned })}
          </Badge>
        ) : null}
      </div>
      {isRunningHeader ? (
        <Progress value={progress} size="xs" aria-label={t('exam.placement.progress', { current: currentNumber, total: totalPlanned })} className="w-full" />
      ) : null}
    </StickyBar>
  )

  if (props.status === 'loading' || props.status === 'error') {
    return (
      <FocusPageShell slot="exam-placement-shell" width="narrow" topBar={topBar} mainClassName="gap-6 pt-6 md:pt-8">
        <SectionSurface className="p-5 md:p-6">
          {props.status === 'error' ? (
            <ExamLoadError title="exam.placement.errorTitle" online={props.online} onRetry={props.onRetry} />
          ) : (
            <ExamRowsSkeleton rows={4} label={t('common.loading')} />
          )}
        </SectionSurface>
      </FocusPageShell>
    )
  }

  return (
    <FocusPageShell
      slot="exam-placement-shell"
      width={shellWidth}
      topBar={topBar}
      mainClassName="gap-6 pt-6 pb-8 md:pt-8 md:pb-10"
      bottomBar={
        isActiveRunner ? (
          <footer className="sticky bottom-0 border-t border-border/80 bg-background/92 backdrop-blur-md pb-safe">
            <div className="mx-auto w-full max-w-180 px-4 py-3 md:px-6">
              <ActionGroup className="w-full sm:justify-between">
                <Button variant="outline" size="lg" disabled={props.answeredCount === 0} onClick={props.onFinish}>
                  {t('exam.placement.finishEarly')}
                </Button>
                {!props.answer.checked ? (
                  <Button size="lg" disabled={!canCheck} onClick={() => props.onCheck()}>
                    {t('exam.attempt.check')}
                  </Button>
                ) : (
                  <Button size="lg" onClick={props.onNext}>
                    {t('exam.attempt.next')}
                    <ChevronRightIcon data-icon="inline-end" aria-hidden="true" />
                  </Button>
                )}
              </ActionGroup>
            </div>
          </footer>
        ) : undefined
      }
    >
      {props.status === 'empty' ? (
        <SectionSurface density="flush" className="px-2 md:p-4">
          <Empty>
            <EmptyHeader>
              <EmptyMedia>
                <CoverIllustration illustrationKey={EMPTY_STATE_ILLUSTRATION['ST-C-EXAM-HUB-EMPTY']} seed="ST-C-EXAM-PLACEMENT-EMPTY" className="size-24" />
              </EmptyMedia>
              <EmptyTitle>{t('exam.placement.emptyTitle')}</EmptyTitle>
              <EmptyDescription>{glueLastWord(t('exam.placement.emptyBody'))}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <AppLink to="/exams" className={buttonVariants({ variant: 'outline' })}>
                {t('exam.placement.back')}
              </AppLink>
            </EmptyContent>
          </Empty>
        </SectionSurface>
      ) : !started && props.status === 'running' ? (
        <motion.section
          data-slot="section-surface"
          data-surface="raised"
          initial={reduced ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduced ? 0 : 0.24 }}
          className={sectionSurfaceClassName({ radius: 'lg', className: 'flex flex-col items-center gap-5 p-6 text-center md:p-10' })}
        >
          <span aria-hidden="true" className="grid size-16 place-items-center rounded-3xl bg-pillar-exam text-pillar-exam-foreground">
            <CompassIcon className="size-8" />
          </span>
          <div className="flex max-w-lg flex-col gap-2">
            <h2 className="text-balance type-title text-foreground">{t('exam.placement.introTitle')}</h2>
            <p className="text-pretty type-body text-muted-foreground">{glueLastWord(t('exam.placement.introBody'))}</p>
          </div>
          {props.formats !== undefined && props.onSelectFormat !== undefined ? (
            <PlacementFormatSelector
              formats={props.formats}
              selectedFormatId={props.selectedFormatId ?? null}
              hasScale={props.hasScale ?? false}
              onSelect={props.onSelectFormat}
            />
          ) : null}
          <ActionGroup>
            <Button size="lg" onClick={() => setStarted(true)}>
              <SparklesIcon data-icon="inline-start" aria-hidden="true" />
              {t('exam.placement.start')}
            </Button>
            <AppLink to="/exams" className={buttonVariants({ variant: 'outline', size: 'lg' })}>
              {t('exam.placement.back')}
            </AppLink>
          </ActionGroup>
        </motion.section>
      ) : isComplete && props.report !== null ? (
        <motion.div
          initial={reduced ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduced ? 0 : 0.28 }}
          className="flex min-w-0 flex-col gap-6 md:gap-8"
        >
          <SectionSurface as="section" radius="lg" className="flex flex-col items-center gap-4 p-6 text-center md:p-8">
            <span aria-hidden="true" className="grid size-14 place-items-center rounded-full bg-success-muted text-success">
              <CheckCircle2Icon className="size-7" />
            </span>
            <h2 className="text-balance type-title text-foreground">{t('exam.placement.resultTitle')}</h2>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {reachedLevel(props.report.estimatedLevel) !== null ? (
                <Badge variant="exam">{t('exam.placement.estimatedLevel', { level: reachedLevel(props.report.estimatedLevel) ?? '' })}</Badge>
              ) : null}
              <Badge variant="accent" className="tabular-nums">
                {t('exam.placement.abilityScore', { score: Math.round(props.report.abilityScore) })}
              </Badge>
            </div>
            <p className="type-body text-muted-foreground">
              {glueLastWord(t('exam.placement.resultSummary', { correct: props.report.correct, total: props.report.answered }))}
            </p>
            <ActionGroup>
              <Button
                size="lg"
                onClick={() => {
                  setStarted(true)
                  props.onRestart()
                }}
              >
                <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
                {t('exam.placement.retake')}
              </Button>
              <AppLink to="/exams" className={buttonVariants({ variant: 'outline', size: 'lg' })}>
                {t('exam.placement.back')}
              </AppLink>
            </ActionGroup>
          </SectionSurface>

          <ExamSkillRadar graph={props.skillGraph} />

          <section aria-labelledby="placement-study-path" className="flex min-w-0 flex-col gap-4">
            <SectionHeading
              id="placement-study-path"
              title={t('exam.placement.pathTitle')}
              description={glueLastWord(t('exam.placement.pathSubtitle'))}
            />
            <BentoGrid columns={2} stretchOddLast className="md:grid-cols-2 md:*:last:odd:col-span-2">
              {props.report.recommendedPath.map((day) => (
                <SectionSurface
                  as="article"
                  key={day.day}
                  slot="placement-day-card"
                  radius="lg"
                  className="@container flex h-full min-w-0 flex-col gap-3 p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="type-item text-foreground">{t('exam.placement.dayLabel', { day: day.day })}</h3>
                    <Badge variant="secondary">
                      {t('exam.placement.focusSkill', {
                        skill: t(day.focusSkill === 'listening' ? 'exam.skill.listening' : 'exam.skill.reading'),
                      })}
                    </Badge>
                  </div>
                  <div className="flex flex-col divide-y divide-border border-t border-border">
                    {day.tasks.map((task, idx) => (
                      <StudyTaskLink key={`${day.day}-${task.activity}-${idx}`} task={task} />
                    ))}
                  </div>
                </SectionSurface>
              ))}
            </BentoGrid>
          </section>
        </motion.div>
      ) : props.current === null ? null : (
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={`${props.current.versionId}:${props.current.ref}`}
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
                unavailable={props.audio.unavailable}
                onRetry={props.audio.onRetry}
              />
            )}
            <SectionSurface radius="lg" className="flex min-w-0 flex-col gap-5 p-4 sm:p-5 md:p-7">
              <ExamGroupBlock group={props.current.step.group} mediaUrls={props.mediaUrls} />
              <ExamQuestionHead step={props.current.step} mediaUrls={props.mediaUrls} />
              <ExamAnswers
                step={props.current.step}
                mediaUrls={props.mediaUrls}
                answer={props.answer.value}
                onAnswer={(value) => {
                  if (value !== null) props.onSelect(value)
                }}
                locked={props.answer.checked}
                right={props.answer.checked ? props.current.rightAnswer : null}
              />
              {props.answer.checked ? (
                <ExamSolution explanation={props.current.explanation} transcript={props.current.transcript} note={null} />
              ) : null}
            </SectionSurface>
          </motion.div>
        </AnimatePresence>
      )}
    </FocusPageShell>
  )
}
