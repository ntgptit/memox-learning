import { CalendarIcon, ChevronRightIcon, TargetIcon } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useT } from '@/shared/hooks/use-t'
import { clampPercent } from '@/shared/lib/percent'
import { AppLink } from '@/shared/ui'

import type { ExamReadiness, ExamTarget } from '../domain/readiness'

import { SKILL_LABEL } from './use-exam-text'

export interface ExamReadinessCardProps {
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

export function ExamReadinessCard({ formatName, target, readiness, onConfigure }: ExamReadinessCardProps) {
  const t = useT()
  const reduced = useReducedMotion()

  if (target === null || readiness === null) {
    return (
      <section aria-labelledby="exam-readiness-invite" className="flex flex-col gap-4 rounded-4xl border border-border bg-surface-raised p-5 shadow-card-rest md:flex-row md:items-center md:justify-between md:p-6">
        <div className="flex min-w-0 items-start gap-3">
          <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-2xl bg-pillar-exam text-pillar-exam-foreground">
            <TargetIcon className="size-5" />
          </span>
          <div className="flex min-w-0 flex-col gap-1">
            <h2 id="exam-readiness-invite" className="type-heading text-foreground">
              {t('exam.readiness.inviteTitle')}
            </h2>
            <p className="type-meta text-muted-foreground">{t('exam.readiness.inviteBody')}</p>
          </div>
        </div>
        <Button variant="outline" onClick={onConfigure} className="shrink-0 self-start md:self-auto">
          {t('exam.readiness.setGoal')}
        </Button>
      </section>
    )
  }

  const percent = clampPercent(readiness.readinessPercent)
  const measured = readiness.currentScore !== null && readiness.targetScore !== null
  return (
    <section aria-labelledby="exam-readiness-title" className="flex flex-col gap-5 rounded-4xl border border-border bg-surface-raised p-5 shadow-card-rest md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="exam-readiness-title" className="type-heading text-foreground">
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
          <p className="type-meta text-muted-foreground">{readinessStatusLine(t, readiness, target.targetLevel)}</p>
        </div>
        <Button variant="outline" size="sm" onClick={onConfigure} className="shrink-0">
          {t('exam.readiness.editGoal')}
        </Button>
      </div>

      {measured ? (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="type-label text-foreground tabular-nums">{t('exam.readiness.percentLabel', { percent })}</span>
            <span className="type-meta text-muted-foreground tabular-nums">{t('exam.readiness.dailyHint', { minutes: readiness.recommendedDailyMinutes })}</span>
          </div>
          <div
            role="progressbar"
            aria-label={t('exam.readiness.percentLabel', { percent })}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            className="h-2.5 w-full overflow-hidden rounded-full bg-rail"
          >
            <motion.div
              initial={reduced ? false : { width: 0 }}
              animate={{ width: `${percent}%` }}
              transition={{ duration: reduced ? 0 : 0.45, ease: 'easeOut' }}
              className="h-full rounded-full bg-rail-fill"
            />
          </div>
        </div>
      ) : (
        <p className="type-meta text-muted-foreground tabular-nums">{t('exam.readiness.dailyHint', { minutes: readiness.recommendedDailyMinutes })}</p>
      )}

      {readiness.topLeverages.length > 0 ? (
        <div className="flex flex-col gap-3 border-t border-border pt-4">
          <h3 className="type-label text-foreground">{t('exam.readiness.leveragesTitle')}</h3>
          <ul className="grid gap-3 md:grid-cols-2">
            {readiness.topLeverages.map((leverage) => (
              <li key={leverage.ref} className="flex h-full items-center justify-between gap-3 rounded-2xl border border-border bg-surface-tint px-4 py-3">
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="truncate type-item text-foreground">{leverage.instruction}</span>
                  <span className="type-meta text-muted-foreground">
                    {t(SKILL_LABEL[leverage.skill])} · {t('exam.readiness.leverageLoss', { points: leverage.averageLostPoints })}
                  </span>
                </div>
                <AppLink
                  to="/exams/sprint"
                  search={{ skill: leverage.skill, focus: leverage.focus }}
                  className="inline-flex shrink-0 items-center gap-1 type-label text-link"
                >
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
