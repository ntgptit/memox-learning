import { UsersIcon } from 'lucide-react'
import { useIntl } from 'react-intl'

import { Badge } from '@/components/ui/badge'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'

import type { ClassRemediation, ClassStudentNeedingHelp } from '../data/exam-class-heatmap'
import type { ClassHeatmapSummary } from '../domain/class-heatmap'

import { EXAM_BENTO_CARD } from './exam-blocks'

function localizeHeatmapSkill(t: ReturnType<typeof useT>, skill: string | null): string {
  if (skill === null) return '—'
  if (skill === 'listening') return t('exam.skill.listening')
  if (skill === 'reading') return t('exam.skill.reading')
  return skill
}

export function HeatmapSummaryTiles({ summary }: { summary: ClassHeatmapSummary }) {
  const t = useT()
  return (
    <section aria-label={t('exam.heatmap.title')} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <div className="rounded-3xl border border-destructive/30 bg-surface-raised p-5 shadow-card-rest">
        <span className="block type-meta text-muted-foreground">{t('exam.heatmap.summaryCritical')}</span>
        <span className="mt-1 block type-title text-destructive tabular-nums">{summary.critical}</span>
      </div>
      <div className="rounded-3xl border border-warning/40 bg-surface-raised p-5 shadow-card-rest">
        <span className="block type-meta text-muted-foreground">{t('exam.heatmap.summaryWatch')}</span>
        <span className="mt-1 block type-title text-foreground tabular-nums">{summary.watch}</span>
      </div>
      <div className="rounded-3xl border border-success/30 bg-surface-raised p-5 shadow-card-rest">
        <span className="block type-meta text-muted-foreground">{t('exam.heatmap.summarySolid')}</span>
        <span className="mt-1 block type-title text-success tabular-nums">{summary.solid}</span>
      </div>
      <div className="rounded-3xl border border-border bg-surface-raised p-5 shadow-card-rest">
        <span className="block type-meta text-muted-foreground">{t('exam.heatmap.summaryWeakestSkill')}</span>
        <span className="mt-1 block type-title text-foreground">{localizeHeatmapSkill(t, summary.weakestSkill)}</span>
      </div>
    </section>
  )
}

export function HeatmapStudentsList({ students }: { students: readonly ClassStudentNeedingHelp[] }) {
  const t = useT()
  return (
    <section aria-labelledby="heatmap-students-heading" className={cn(EXAM_BENTO_CARD, 'flex flex-col gap-4')}>
      <div className="flex items-center gap-2">
        <UsersIcon aria-hidden="true" className="size-5 text-muted-foreground" />
        <h2 id="heatmap-students-heading" className="type-heading text-foreground">
          {t('exam.heatmap.studentsTitle')}
        </h2>
      </div>
      {students.length === 0 ? (
        <p className="type-meta text-muted-foreground">{t('exam.heatmap.studentsEmpty')}</p>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {students.map((student) => (
            <li key={student.userId} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-surface-tint px-4 py-3">
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="truncate type-item text-foreground">{student.displayName ?? t('exam.arena.anonymousName')}</span>
                <span className="type-meta text-muted-foreground">
                  {t('exam.heatmap.studentAttempts', { count: student.attemptCount })}
                  {student.weakestSkill === null ? '' : ` · ${t('exam.heatmap.studentWeakest', { skill: localizeHeatmapSkill(t, student.weakestSkill) })}`}
                </span>
              </div>
              {student.averagePercent === null ? null : (
                <Badge variant="secondary">{t('exam.heatmap.studentAvg', { percent: Math.round(student.averagePercent) })}</Badge>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export function HeatmapAssignedList({ remediations }: { remediations: readonly ClassRemediation[] }) {
  const t = useT()
  const intl = useIntl()
  return (
    <section aria-labelledby="heatmap-assigned-heading" className={cn(EXAM_BENTO_CARD, 'flex flex-col gap-3')}>
      <h2 id="heatmap-assigned-heading" className="type-heading text-foreground">
        {t('exam.heatmap.assignedListTitle')}
      </h2>
      {remediations.length === 0 ? (
        <p className="type-meta text-muted-foreground">{t('exam.heatmap.assignedEmpty')}</p>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {remediations.map((item) => (
            <li key={item.id} className="flex flex-col gap-1 rounded-2xl border border-border bg-surface-tint px-4 py-3">
              <span className="type-item text-foreground">{item.title}</span>
              <span className="type-meta text-muted-foreground">
                {item.examTitle} · {t('exam.hub.remediationQuestions', { count: item.questionRefs.length })}
                {item.dueAt === null ? '' : ` · ${t('exam.hub.remediationDue', { date: intl.formatDate(new Date(item.dueAt), { dateStyle: 'medium' }) })}`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
