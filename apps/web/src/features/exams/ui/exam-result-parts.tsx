import { motion, useReducedMotion } from 'motion/react'
import { useIntl } from 'react-intl'

import { Badge } from '@/components/ui/badge'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { BentoGrid, BentoGridItem, SectionSurface } from '@/shared/ui'

import type { SectionScore } from '../domain/exam-model'
import { percent, type GroupStanding, type LevelRuler } from '../domain/result-summary'
import type { TrendPoint } from '../screens/exam-result-model'

import { ExamGroupHeading } from './exam-blocks'
import { ExamText } from './exam-question'
import { shareStyle } from './exam-ui'
import { SKILL_LABEL } from './use-exam-text'

const LABEL_EDGE = 0.08
const MIN_LABEL_GAP = 0.11

function Meter({ share }: { share: number }) {
  const reduced = useReducedMotion()
  return (
    <span aria-hidden="true" className="relative block h-2 overflow-hidden rounded-full bg-rail">
      {share <= 0 ? null : (
        <motion.span
          initial={reduced ? false : { scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: reduced ? 0 : 0.45, ease: 'easeOut' }}
          style={{ ...shareStyle('--fill', share), transformOrigin: 'left' }}
          className="absolute inset-y-0 left-0 w-(--fill) rounded-full bg-rail-fill"
        />
      )}
    </span>
  )
}

function labelShift(at: number): string {
  if (at < LABEL_EDGE) return 'translate-x-0'
  return at > 1 - LABEL_EDGE ? '-translate-x-full' : '-translate-x-1/2'
}

function spacedMarks(marks: LevelRuler['marks']): LevelRuler['marks'] {
  const kept: LevelRuler['marks'] = []
  for (const mark of marks) {
    const previous = kept.at(-1)
    if (previous === undefined || mark.at - previous.at >= MIN_LABEL_GAP) kept.push(mark)
  }
  return kept
}

export function LevelRulerBlock({ ruler }: { ruler: LevelRuler }) {
  const t = useT()
  const reduced = useReducedMotion()
  const labels = spacedMarks(ruler.marks)
  return (
    <SectionSurface as="section" slot="result-bands-card" aria-labelledby="exam-result-bands" data-part="bands" className="@container flex h-full flex-col p-5 md:p-6">
      <ExamGroupHeading id="exam-result-bands" title={t('exam.result.bands')} />
      <div data-part="bands/ruler" className="@container flex flex-col gap-2 pb-4">
        <span aria-hidden="true" className="relative block h-2 rounded-full bg-rail">
          {ruler.fill <= 0 ? null : (
            <motion.span
              initial={reduced ? false : { scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: reduced ? 0 : 0.5, ease: 'easeOut' }}
              style={{ ...shareStyle('--fill', ruler.fill), transformOrigin: 'left' }}
              className="absolute inset-y-0 left-0 w-(--fill) rounded-full bg-rail-fill"
            />
          )}
          {ruler.marks.map((mark) => (
            <span key={mark.level} style={shareStyle('--at', mark.at)} className="absolute -inset-y-1 left-(--at) w-0.5 -translate-x-1/2 rounded-full bg-foreground" />
          ))}
        </span>
        <span aria-hidden="true" className="relative hidden min-h-5 type-meta text-muted-foreground tabular-nums @sm:block">
          <span className="invisible">0</span>
          {labels.map((mark) => (
            <span key={mark.level} style={shareStyle('--at', mark.at)} className={cn('absolute top-0 left-(--at)', labelShift(mark.at))}>
              {mark.minTotal}
            </span>
          ))}
        </span>
      </div>
      <ul data-part="bands/rows" className="flex flex-col divide-y divide-border border-t border-border">
        {ruler.marks.map((mark) => (
          <li key={mark.level} className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 py-3">
            <span className="type-item text-foreground">{t('exam.hub.level', { level: mark.level })}</span>
            <span className="type-meta text-muted-foreground tabular-nums">{t('exam.result.bandFrom', { min: mark.minTotal })}</span>
            <span className="ml-auto flex items-center gap-3">
              {mark.reached ? null : <span className="type-meta text-muted-foreground tabular-nums">{t('exam.result.bandShort', { gap: mark.short })}</span>}
              <Badge variant={mark.reached ? 'success' : 'outline'}>{t(mark.reached ? 'exam.result.bandReached' : 'exam.result.bandMissed')}</Badge>
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-auto pt-4 type-meta text-muted-foreground">{t('exam.result.levelNote')}</p>
    </SectionSurface>
  )
}

export function SectionScores({ sections }: { sections: readonly SectionScore[] }) {
  const t = useT()
  if (sections.length === 0) return null
  return (
    <section aria-labelledby="exam-result-sections" data-part="sections" className="flex flex-col">
      <h2 id="exam-result-sections" className="sr-only type-heading">
        {t('exam.result.sections')}
      </h2>
      <BentoGrid as="ul" columns={2} stretchOddLast data-part="sections/rows">
        {sections.map((section) => {
          const blank = section.total - section.answered
          return (
            <BentoGridItem as="li" key={section.skill}>
              <SectionSurface surface="tray" className="flex h-full flex-col justify-between gap-4 p-5 md:p-6">
                <div className="flex items-baseline justify-between gap-4">
                  <span className="type-heading text-foreground">{t(SKILL_LABEL[section.skill])}</span>
                  <span className="type-heading text-foreground tabular-nums">{t('exam.result.sectionScore', { score: section.score, max: section.maxScore })}</span>
                </div>
                <div className="flex flex-col gap-2">
                  <Meter share={section.maxScore <= 0 ? 0 : section.score / section.maxScore} />
                  <span className="type-meta text-muted-foreground">
                    {blank > 0 ? t('exam.result.sectionLineBlank', { correct: section.correct, total: section.total, blank }) : t('exam.result.sectionLine', { correct: section.correct, total: section.total })}
                  </span>
                </div>
              </SectionSurface>
            </BentoGridItem>
          )
        })}
      </BentoGrid>
    </section>
  )
}

export function WeakGroups({ groups }: { groups: readonly GroupStanding[] }) {
  const t = useT()
  return (
    <SectionSurface as="section" slot="result-weak-card" aria-labelledby="exam-result-weak" data-part="weak" className="@container flex h-full flex-col p-5 md:p-6">
      <ExamGroupHeading id="exam-result-weak" title={t('exam.result.weakGroups')} hint={t('exam.result.weakGroupsHint')} />
      <ul data-part="weak/rows" className="flex flex-col divide-y divide-border border-t border-border">
        {groups.map((group) => (
          <li key={group.ref} className="flex min-w-0 flex-col gap-2 py-3 last:pb-0">
            <span className="flex items-baseline justify-between gap-4">
              <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
                <span className="type-item text-foreground tabular-nums">
                  {group.first === group.last ? t('exam.result.questionNumber', { number: group.first }) : t('exam.result.groupRange', { first: group.first, last: group.last })}
                </span>
                <span className="type-meta text-muted-foreground">{t(SKILL_LABEL[group.skill])}</span>
              </span>
              <span className="type-item text-foreground tabular-nums">{t('exam.overview.percent', { value: percent(group.right, group.total) })}</span>
            </span>
            <Meter share={group.right / group.total} />
            <span className="flex min-w-0 items-baseline justify-between gap-4 type-meta text-muted-foreground">
              {group.instruction === '' ? <span /> : <ExamText text={group.instruction} className="line-clamp-1 min-w-0" />}
              <span className="shrink-0 tabular-nums">{t('exam.result.sectionLine', { correct: group.right, total: group.total })}</span>
            </span>
          </li>
        ))}
      </ul>
    </SectionSurface>
  )
}

export function RecentAttempts({ points, attemptId, hint }: { points: readonly TrendPoint[]; attemptId: string; hint: string }) {
  const t = useT()
  const intl = useIntl()
  return (
    <SectionSurface as="section" slot="result-recent-card" aria-labelledby="exam-result-recent" data-part="recent" className="@container flex h-full flex-col p-5 md:p-6">
      <ExamGroupHeading id="exam-result-recent" title={t('exam.result.recent')} hint={hint} />
      <div className="mt-auto flex flex-col justify-end pt-2">
        <ol className="flex h-48 items-end justify-around gap-4 border-b border-border">
          {points.map((point) => {
            const height = point.maxScore === 0 ? 0 : Math.round((point.totalScore / point.maxScore) * 100)
            return (
              <li key={point.attemptId} className="flex h-full w-12 flex-col justify-end">
                <span className="sr-only type-meta">{t('exam.result.bar', { score: point.totalScore, date: intl.formatDate(point.submittedAt, { day: '2-digit', month: '2-digit' }) })}</span>
                {height === 0 ? null : <span aria-hidden="true" className={cn('block w-full rounded-t-xl', point.attemptId === attemptId ? 'bg-primary' : 'bg-rail-fill-soft')} style={{ height: `${height}%` }} />}
              </li>
            )
          })}
        </ol>
      </div>
    </SectionSurface>
  )
}
