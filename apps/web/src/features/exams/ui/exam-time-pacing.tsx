import { ChevronRightIcon } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'

import { Badge } from '@/components/ui/badge'
import type { MessageId } from '@/l10n/messages'
import { useT } from '@/shared/hooks/use-t'
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { cn } from '@/shared/lib/utils'
import { AppLink, SectionSurface } from '@/shared/ui'

import type { ResultQuestion } from '../domain/exam-model'
import { analyzeTimePacing, type OutcomeFilter, type PacingQuadrant, type SectionBudgets } from '../domain/result-summary'
import type { ExamLink } from '../hooks/use-exam-routes'

import { ExamGroupHeading } from './exam-blocks'
import { shareStyle } from './exam-ui'
import { SKILL_LABEL } from './use-exam-text'

export interface ExamTimePacingProps {
  questions: readonly ResultQuestion[]
  sectionBudgets: SectionBudgets | null
  review: (search?: { q?: number; filter?: OutcomeFilter }) => ExamLink
}

interface PacingBucket {
  id: PacingQuadrant
  label: MessageId
  pillClass: string
  barClass: string
}

const BUCKETS: readonly PacingBucket[] = [
  { id: 'fast_right', label: 'exam.pacing.fastRight', pillClass: 'bg-success-muted text-success', barClass: 'bg-success' },
  { id: 'slow_right', label: 'exam.pacing.slowRight', pillClass: 'bg-pillar-award text-pillar-award-foreground', barClass: 'bg-pillar-award-foreground' },
  { id: 'rushed_wrong', label: 'exam.pacing.rushedWrong', pillClass: 'bg-pillar-story text-pillar-story-foreground', barClass: 'bg-pillar-story-foreground' },
  { id: 'time_trap', label: 'exam.pacing.timeTrap', pillClass: 'bg-destructive-muted text-destructive', barClass: 'bg-destructive' },
  { id: 'wrong', label: 'exam.pacing.wrong', pillClass: 'bg-chip text-foreground', barClass: 'bg-muted-foreground' },
  { id: 'unanswered', label: 'exam.outcome.unanswered', pillClass: 'bg-surface-tint text-muted-foreground', barClass: 'bg-chip' },
]

export function ExamTimePacing({ questions, sectionBudgets, review }: ExamTimePacingProps) {
  const t = useT()
  const reduced = useReducedMotion()
  const pacing = analyzeTimePacing(questions, sectionBudgets)
  if (pacing.averageMs <= 0 || questions.length === 0) return null

  const avgSeconds = Math.max(1, Math.round(pacing.averageMs / 1000))
  const traps = pacing.counts.time_trap
  const headline =
    traps > 0
      ? t('exam.pacing.headline', { avg: avgSeconds, traps })
      : t('exam.pacing.headlineClean', { avg: avgSeconds })

  const total = questions.length

  return (
    <SectionSurface as="section" slot="result-pacing-card" aria-labelledby="exam-result-pacing" data-part="pacing" className="@container flex h-full flex-col gap-4 p-5 md:p-6">
      <ExamGroupHeading id="exam-result-pacing" title={t('exam.pacing.title')} hint={headline} />
      <div aria-hidden="true" className="flex h-3 w-full overflow-hidden rounded-full bg-rail">
        {BUCKETS.map((bucket) => {
          const count = pacing.counts[bucket.id]
          if (count <= 0) return null
          return (
            <motion.span
              key={bucket.id}
              initial={reduced ? false : { scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: reduced ? 0 : 0.4, ease: 'easeOut' }}
              style={{ ...shareStyle('--fill', count / total), transformOrigin: 'left' }}
              className={cn('h-full w-(--fill)', bucket.barClass)}
            />
          )
        })}
      </div>
      <ul className="grid grid-cols-1 gap-2 @xs:grid-cols-2">
        {BUCKETS.filter((bucket) => bucket.id !== 'unanswered' || pacing.counts.unanswered > 0).map((bucket) => (
          <li key={bucket.id} className={cn('flex items-center justify-between gap-2 rounded-2xl px-3 py-2', bucket.pillClass)}>
            <span className="type-meta">{glueLastWord(t(bucket.label))}</span>
            <span className="type-item tabular-nums">{pacing.counts[bucket.id]}</span>
          </li>
        ))}
      </ul>
      {pacing.topTimeTraps.length === 0 ? null : (
        <div className="flex flex-col gap-2 border-t border-border pt-4">
          <h3 className="type-label text-muted-foreground">{t('exam.pacing.trapsHeading')}</h3>
          <ul className="flex flex-col divide-y divide-border">
            {pacing.topTimeTraps.map((point) => (
              <li key={point.ref}>
                <AppLink
                  {...review({ q: point.number })}
                  className="flex min-h-11 items-center justify-between gap-3 rounded-xl px-2 py-2 hover:bg-surface-tint"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="type-item text-foreground tabular-nums">{t('exam.result.questionNumber', { number: point.number })}</span>
                    <Badge variant="exam">{t(SKILL_LABEL[point.skill])}</Badge>
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    <span className="type-meta text-destructive tabular-nums">
                      {t('exam.pacing.seconds', { seconds: Math.max(1, Math.round(point.timeMs / 1000)) })}
                    </span>
                    <ChevronRightIcon aria-hidden="true" className="size-4 text-muted-foreground" />
                  </span>
                </AppLink>
              </li>
            ))}
          </ul>
        </div>
      )}
    </SectionSurface>
  )
}
