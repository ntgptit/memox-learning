import { CalendarIcon, ChevronRightIcon, TargetIcon } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useT } from '@/shared/hooks/use-t'
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { clampPercent } from '@/shared/lib/percent'
import { cn } from '@/shared/lib/utils'
import { AppLink } from '@/shared/ui'

import type { ExamReadiness, ExamTarget } from '../domain/readiness'

import { GROUP_LINK } from './exam-blocks'
import { SKILL_LABEL } from './use-exam-text'

export interface ExamReadinessBlockProps {
  formatName: string
  target: ExamTarget | null
  readiness: ExamReadiness | null
  onConfigure: () => void
}

function readinessStatusLine(t: ReturnType<typeof useT>, readiness: ExamReadiness, level: number): string {
  const { currentScore, targetScore, scoreGap } = readiness
  if (currentScore === null) return targetScore === null ? t('exam.readiness.noScoreNoThreshold', { level }) : t('exam.readiness.noScoreYet', { target: targetScore })
  if (targetScore === null) return t('exam.readiness.noThreshold', { current: currentScore, level })
  if (scoreGap === 0) return t('exam.readiness.goalReached', { current: currentScore, target: targetScore })
  return t('exam.readiness.scoreGap', { current: currentScore, gap: scoreGap ?? 0, target: targetScore })
}

function GoalInvite({ onConfigure }: { onConfigure: () => void }) {
  const t = useT()
  return (
    <section aria-labelledby="exam-readiness-invite" data-part="goal" className="flex items-start gap-4 border-y border-border py-4 md:items-center">
      <span aria-hidden="true" data-part="goal/ti" className="grid size-11 shrink-0 place-items-center rounded-xl bg-pillar-exam text-pillar-exam-foreground">
        <TargetIcon className="size-5" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-3 md:flex-row md:items-center md:justify-between md:gap-4">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 id="exam-readiness-invite" data-part="goal/tt" className="type-item text-foreground">
            {t('exam.readiness.inviteTitle')}
          </h2>
          <p data-part="goal/st" className="type-meta text-muted-foreground">{t('exam.readiness.inviteBody')}</p>
        </div>
        <Button variant="outline" data-part="goal/btn" onClick={onConfigure}>
          {t('exam.readiness.setGoal')}
        </Button>
      </div>
    </section>
  )
}

export function ExamReadinessBlock({ formatName, target, readiness, onConfigure }: ExamReadinessBlockProps) {
  const t = useT()
  const reduced = useReducedMotion()

  if (target === null || readiness === null) return <GoalInvite onConfigure={onConfigure} />

  const percent = clampPercent(readiness.readinessPercent)
  const measured = readiness.currentScore !== null && readiness.targetScore !== null
  return (
    <section aria-labelledby="exam-readiness-title" data-part="goal" className="grid gap-x-4 md:grid-cols-fill-content">
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
        <h2 id="exam-readiness-title" data-part="goal/h2" className="type-heading text-foreground">
          {t('exam.readiness.title', { format: formatName })}
        </h2>
        <Badge variant="exam">{t('exam.level', { level: target.targetLevel })}</Badge>
        {readiness.examDay !== null ? (
          <Badge variant={readiness.examDay.kind === 'past' ? 'secondary' : 'accent'}>
            <CalendarIcon aria-hidden="true" />
            {readiness.examDay.kind === 'upcoming'
              ? t('exam.readiness.countdown', { days: readiness.examDay.days })
              : readiness.examDay.kind === 'today'
                ? t('exam.readiness.examToday')
                : t('exam.readiness.examPast')}
          </Badge>
        ) : null}
      </div>

      <div className="mt-3 grid gap-x-4 md:col-span-2 md:row-start-2 md:grid-cols-fill-content">
        {measured ? (
          <>
            <span className="type-label text-foreground tabular-nums">{t('exam.readiness.percentLabel', { percent })}</span>
            <div
              role="progressbar"
              aria-label={t('exam.readiness.percentLabel', { percent })}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
              className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-rail md:col-span-2"
            >
              <motion.div
                initial={reduced ? false : { width: 0 }}
                animate={{ width: `${percent}%` }}
                transition={{ duration: reduced ? 0 : 0.45, ease: 'easeOut' }}
                className="h-full rounded-full bg-rail-fill"
              />
            </div>
          </>
        ) : null}
        <p className={cn('type-meta text-muted-foreground', measured && 'mt-2.5 md:col-span-2')}>{readinessStatusLine(t, readiness, target.targetLevel)}</p>
        <p className="type-meta text-muted-foreground tabular-nums md:col-start-2 md:row-start-1">{t('exam.readiness.dailyHint', { minutes: readiness.recommendedDailyMinutes })}</p>
      </div>

      <Button variant="link" size="sm" data-part="goal/btn" onClick={onConfigure} className="justify-self-start px-0 md:col-start-2 md:row-start-1 md:self-center">
        {t('exam.readiness.editGoal')}
        <ChevronRightIcon aria-hidden="true" />
      </Button>

      {readiness.topLeverages.length > 0 ? (
        <div className="mt-2 md:col-span-2 md:mt-5">
          <h3 className="type-label text-foreground">{glueLastWord(t('exam.readiness.leveragesTitle'))}</h3>
          <ul className="mt-2.5 grid md:grid-cols-2 md:gap-x-14">
            {readiness.topLeverages.map((leverage) => (
              <li key={leverage.ref} className="flex min-h-18 min-w-0 items-center justify-between gap-4 border-b border-border py-3 first:border-t md:border-t">
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="truncate type-item text-foreground">{leverage.instruction}</span>
                  <span className="type-meta text-muted-foreground">
                    {glueLastWord(`${t(SKILL_LABEL[leverage.skill])} · ${t('exam.readiness.leverageLoss', { points: leverage.averageLostPoints })}`)}
                  </span>
                </div>
                <AppLink to="/exams/sprint" search={{ skill: leverage.skill, focus: leverage.focus }} className={GROUP_LINK}>
                  {t('exam.readiness.jumpSprint')}
                  <ChevronRightIcon aria-hidden="true" className="size-4" />
                </AppLink>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  )
}
