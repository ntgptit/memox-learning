import { UsersIcon } from 'lucide-react'
import { useIntl } from 'react-intl'

import { Badge } from '@/components/ui/badge'
import { useT } from '@/shared/hooks/use-t'
import { BentoGrid, SectionSurface } from '@/shared/ui'

import type { ClassRemediation, ClassStudentNeedingHelp } from '../data/exam-class-heatmap'
import type { ClassHeatmapSummary } from '../domain/class-heatmap'

function localizeHeatmapSkill(t: ReturnType<typeof useT>, skill: string | null): string {
  if (skill === null) return '—'
  if (skill === 'listening') return t('exam.skill.listening')
  if (skill === 'reading') return t('exam.skill.reading')
  return skill
}

export function HeatmapSummaryTiles({ summary, asTray = false }: { summary: ClassHeatmapSummary; asTray?: boolean }) {
  const t = useT()
  const surface = asTray ? 'tray' : 'raised'
  return (
    <section aria-label={t('exam.heatmap.title')} className="min-w-0">
      <BentoGrid columns={2} className="sm:grid-cols-2 lg:grid-cols-4">
        <SectionSurface surface={surface} density="compact" className="flex flex-col justify-between gap-1 border-destructive/30 p-4">
          <span className="block type-meta text-muted-foreground">{t('exam.heatmap.summaryCritical')}</span>
          <span className="block type-title text-destructive tabular-nums">{summary.critical}</span>
        </SectionSurface>
        <SectionSurface surface={surface} density="compact" className="flex flex-col justify-between gap-1 border-warning/40 p-4">
          <span className="block type-meta text-muted-foreground">{t('exam.heatmap.summaryWatch')}</span>
          <span className="block type-title text-foreground tabular-nums">{summary.watch}</span>
        </SectionSurface>
        <SectionSurface surface={surface} density="compact" className="flex flex-col justify-between gap-1 border-success/30 p-4">
          <span className="block type-meta text-muted-foreground">{t('exam.heatmap.summarySolid')}</span>
          <span className="block type-title text-success tabular-nums">{summary.solid}</span>
        </SectionSurface>
        <SectionSurface surface={surface} density="compact" className="flex flex-col justify-between gap-1 p-4">
          <span className="block type-meta text-muted-foreground">{t('exam.heatmap.summaryWeakestSkill')}</span>
          <span className="block type-title text-foreground">{localizeHeatmapSkill(t, summary.weakestSkill)}</span>
        </SectionSurface>
      </BentoGrid>
    </section>
  )
}

export function HeatmapStudentsList({ students }: { students: readonly ClassStudentNeedingHelp[] }) {
  const t = useT()
  return (
    <SectionSurface as="section" aria-labelledby="heatmap-students-heading" className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <UsersIcon aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
        <h2 id="heatmap-students-heading" className="type-heading text-foreground large-type:max-md:type-item">
          {t('exam.heatmap.studentsTitle')}
        </h2>
      </div>
      {students.length === 0 ? (
        <p className="type-meta text-muted-foreground">{t('exam.heatmap.studentsEmpty')}</p>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {students.map((student) => {
            const studentName = student.displayName ?? t('exam.arena.anonymousName')
            return (
              <li key={student.userId} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-surface-tint px-4 py-3">
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span data-free-name="" className="truncate type-item text-foreground">
                    {studentName}
                  </span>
                  <span className="type-meta text-muted-foreground">
                    {t('exam.heatmap.studentAttempts', { count: student.attemptCount })}
                    {student.weakestSkill === null ? '' : `\u00A0· ${t('exam.heatmap.studentWeakest', { skill: localizeHeatmapSkill(t, student.weakestSkill) })}`}
                  </span>
                </div>
                {student.averagePercent === null ? null : (
                  <Badge variant="secondary">{t('exam.heatmap.studentAvg', { percent: Math.round(student.averagePercent) })}</Badge>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </SectionSurface>
  )
}

export function HeatmapAssignedList({ remediations }: { remediations: readonly ClassRemediation[] }) {
  const t = useT()
  const intl = useIntl()
  return (
    <SectionSurface as="section" aria-labelledby="heatmap-assigned-heading" className="flex flex-col gap-3">
      <h2 id="heatmap-assigned-heading" className="type-heading text-foreground large-type:max-md:type-item">
        {t('exam.heatmap.assignedListTitle')}
      </h2>
      {remediations.length === 0 ? (
        <p className="type-meta text-muted-foreground">{t('exam.heatmap.assignedEmpty')}</p>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {remediations.map((item) => (
            <li key={item.id} className="flex min-w-0 flex-col gap-1 rounded-2xl border border-border bg-surface-tint px-4 py-3">
              <span data-free-name="" className="min-w-0 break-words type-item text-foreground">
                {item.title}
              </span>
              <span className="type-meta text-muted-foreground">
                {item.examTitle}
                {'\u00A0· '}
                {t('exam.hub.remediationQuestions', { count: item.questionRefs.length })}
                {item.dueAt === null ? '' : `\u00A0· ${t('exam.hub.remediationDue', { date: intl.formatDate(new Date(item.dueAt), { dateStyle: 'medium' }) })}`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </SectionSurface>
  )
}
