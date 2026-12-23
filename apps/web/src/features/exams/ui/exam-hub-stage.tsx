import { ChevronRightIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { useIntl } from 'react-intl'

import { buttonVariants } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { useT } from '@/shared/hooks/use-t'
import { clampPercent } from '@/shared/lib/percent'
import { cn } from '@/shared/lib/utils'
import { AppLink, ExamPaper, LogoMonogram } from '@/shared/ui'

import { attemptProgress } from '../domain/attempt-progress'

import type { ExamListItem } from './exam-list-row'
import { minutesOf, openAttemptLines, scopeLine, scopeName, sizeLine, type OpenAttemptItem, type Translate } from './use-exam-text'

export type ExamHubStageItem = { kind: 'resume'; attempt: OpenAttemptItem; others: number } | { kind: 'newest'; exam: ExamListItem }

const LIFT = 'min-w-0 rounded-4xl shadow-paper-lift'
const BLOCK = 'dark scheme-stage @container grid h-full grid-cols-fill-content overflow-hidden rounded-4xl bg-stage bg-stage-exam text-foreground md:min-h-100 md:grid-rows-fill-content'
const WORDS = 'relative flex min-w-0 flex-col items-start pt-5 pb-3 pl-5 large-type:pr-5 md:pt-8 md:pb-3.5 md:pl-10 md:large-type:pr-10'
const FOOT = 'relative col-span-2 row-start-2 flex min-w-0 flex-col px-5 md:col-span-1 md:pr-0 md:pb-8 md:pl-10 md:large-type:pr-10'
const TITLE_ID = 'exam-hub-stage-title'

interface StageWords {
  label: string
  title: string
  status: string
  time: string
  spokenSize: string | null
  figure: number
  unit: string
  sheetPart: string
  progress: { label: string; percent: number } | null
}

function resumeWords(t: Translate, attempt: OpenAttemptItem): StageWords {
  const { answered, total } = attemptProgress(attempt.answered, attempt.total)
  const lines = openAttemptLines(t, attempt)
  return {
    label: t('exam.hub.badgeRunning'),
    title: attempt.title,
    status: scopeLine(t, attempt.mode, attempt.skill),
    time: lines.time,
    spokenSize: null,
    figure: answered,
    unit: t('exam.hub.stage.ofTotal', { total }),
    sheetPart: scopeName(t, attempt.skill ?? 'full'),
    progress: { label: lines.progress, percent: clampPercent(lines.percent) },
  }
}

function takenLine(t: Translate, exam: ExamListItem): string {
  if (exam.myAttempts === 0) return t('exam.overview.emptyTitle')
  if (exam.myBest === null) return t('exam.row.attempts', { count: exam.myAttempts })
  return t('exam.row.attemptsBest', { count: exam.myAttempts, score: exam.myBest.score, max: exam.myBest.max })
}

function newestWords(t: Translate, exam: ExamListItem): StageWords {
  const [onlySkill, ...otherSkills] = new Set(exam.sections.map((section) => section.skill))
  const seconds = exam.sections.reduce((sum, section) => sum + section.durationSeconds, 0)
  return {
    label: t('exam.hub.stage.newest'),
    title: exam.title,
    status: takenLine(t, exam),
    time: t('exam.hub.stage.minutes', { minutes: minutesOf(seconds) }),
    spokenSize: sizeLine(t, exam.sections, exam.questionCount),
    figure: exam.questionCount,
    unit: t('exam.hub.stage.questions', { count: exam.questionCount }),
    sheetPart: scopeName(t, onlySkill === undefined || otherSkills.length > 0 ? 'full' : onlySkill),
    progress: null,
  }
}

function Watermark() {
  return <LogoMonogram className="absolute -top-21.5 -left-49 size-128 opacity-5 md:-top-72.5 md:-left-100 md:size-275" />
}

function StageBlock({ words, action, others }: { words: StageWords; action: ReactNode; others?: ReactNode }) {
  const { locale, formatNumber } = useIntl()
  return (
    <div className={LIFT}>
      <section aria-labelledby={TITLE_ID} data-part="band" className={BLOCK}>
        <Watermark />
        <div className={WORDS}>
          <p data-part="band/lb" className="inline-flex w-fit items-center rounded-full border border-border bg-card px-3 py-1 type-label text-muted-foreground">{words.label}</p>
          <h2 id={TITLE_ID} data-part="band/h2" data-free-name="" className="mt-3.5 line-clamp-2 break-keep type-title">{words.title}</h2>
          <p data-part="band/meta" className="mt-1 type-meta text-muted-foreground md:mt-0.5 md:type-lead">
            <span>{words.status}.</span> <span aria-hidden={words.spokenSize === null ? undefined : true} className="whitespace-nowrap">{words.time}</span>
            {words.spokenSize === null ? null : <span className="sr-only"> {words.spokenSize}</span>}
          </p>
          <p aria-hidden="true" data-part="band/score" className="mt-4.5 flex flex-wrap items-baseline gap-x-2 md:mt-auto md:gap-x-3 md:pt-3">
            <span data-part="band/score/b" className="type-score">{formatNumber(words.figure)}</span>
            <span data-part="band/score/u" className="type-lead whitespace-nowrap text-muted-foreground">{words.unit}</span>
          </p>
        </div>
        <div aria-hidden="true" className="relative col-start-2 row-start-1 self-center pr-5 pl-3 md:row-span-2 md:pr-10 md:pl-6 large-type:hidden">
          <ExamPaper part="band/scl" size="stage" format={words.sheetPart} lang={locale} label={words.sheetPart} />
        </div>
        <div className={cn(FOOT, others === undefined ? 'pb-5' : 'pb-2')}>
          {words.progress === null ? null : <Progress data-part="band/bar" value={words.progress.percent} aria-label={words.progress.label} className="md:max-w-90" />}
          <div className={cn('flex flex-col gap-1 md:flex-row md:flex-wrap md:items-center md:gap-x-6', words.progress === null ? 'mt-1 md:mt-2.5' : 'mt-4 md:mt-6')}>
            {action}
            {others}
          </div>
        </div>
      </section>
    </div>
  )
}

const ACTION = buttonVariants({ size: 'lg', className: 'w-full md:w-auto' })

export function ExamHubStage({ item }: { item: ExamHubStageItem }) {
  const t = useT()
  if (item.kind === 'newest') {
    const { exam } = item
    return (
      <StageBlock
        words={newestWords(t, exam)}
        action={
          <AppLink to="/exams/$examId" params={{ examId: exam.examId }} aria-label={t('exam.hub.stage.takeLabel', { title: exam.title })} data-primary-action="" data-part="band/btn" className={ACTION}>
            {t('exam.hub.stage.take')}
          </AppLink>
        }
      />
    )
  }
  const { attempt, others } = item
  return (
    <StageBlock
      words={resumeWords(t, attempt)}
      action={
        <AppLink to="/exams/attempts/$attemptId" params={{ attemptId: attempt.attemptId }} aria-label={t('exam.hub.resumeOther', { title: attempt.title })} data-primary-action="" data-part="band/btn" className={ACTION}>
          {t('exam.attempt.resume')}
        </AppLink>
      }
      others={
        others === 0 ? undefined : (
          <AppLink to="/exams/open" data-part="band/more" className="inline-flex min-h-11 items-center justify-between gap-1 rounded-xl type-label whitespace-nowrap text-foreground md:min-h-13 md:type-button">
            {t('exam.hub.stage.others', { count: others })}
            <ChevronRightIcon aria-hidden="true" className="size-4.5 shrink-0" />
          </AppLink>
        )
      }
    />
  )
}

export function ExamHubStageSkeleton() {
  const t = useT()
  return (
    <div className={LIFT}>
      <div role="status" aria-busy="true" aria-label={t('common.loading')} data-part="band" className={BLOCK}>
        <Watermark />
        <div className={WORDS}>
          <Skeleton className="h-7 w-28" />
          <Skeleton className="mt-4.5 h-5 w-40 md:mt-5 md:h-10 md:w-72" />
          <Skeleton className="mt-2.5 h-9 w-36 md:mt-3.5 md:h-5 md:w-80" />
          <Skeleton className="mt-5 h-14 w-32 md:mt-auto md:h-20 md:w-44" />
        </div>
        <div className={cn(FOOT, 'pb-5')}>
          <Skeleton className="h-3 w-full md:max-w-90" />
          <Skeleton className="mt-4 h-12 w-full md:mt-6 md:h-13 md:w-36" />
        </div>
      </div>
    </div>
  )
}
