import { useState } from 'react'

import { buttonVariants } from '@/components/ui/button'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { AppLink, SectionSurface } from '@/shared/ui'

import type { ResultQuestion } from '../domain/exam-model'
import { countOutcomes, filterByOutcome, OUTCOME_FILTERS, outcomeOf, type OutcomeFilter } from '../domain/result-summary'
import type { ExamLink } from '../hooks/use-exam-routes'

import { ExamGroupHeading } from './exam-blocks'
import { SKILL_LABEL } from './use-exam-text'

const FILTER_LABEL = { all: 'exam.chip.all', wrong: 'exam.chip.wrong', unanswered: 'exam.chip.unanswered', correct: 'exam.chip.correct' } as const
const OUTCOME_LABEL = { correct: 'exam.outcome.correct', wrong: 'exam.outcome.wrong', unanswered: 'exam.outcome.unanswered' } as const
const OUTCOME_VARIANT = { correct: 'right', wrong: 'wrong', unanswered: 'outline' } as const
const SWATCH = {
  correct: 'bg-success-muted inset-ring inset-ring-success/40',
  wrong: 'bg-destructive-muted inset-ring inset-ring-destructive/40',
  unanswered: 'bg-card inset-ring inset-ring-field-edge/60',
} as const

export interface QuestionMapProps {
  questions: readonly ResultQuestion[]
  review: (search?: { q?: number; filter?: OutcomeFilter }) => ExamLink
}

export function QuestionMap({ questions, review }: QuestionMapProps) {
  const t = useT()
  const [filter, setFilter] = useState<OutcomeFilter>('all')
  const counts = countOutcomes(questions)
  const shown = filterByOutcome(questions, filter)
  const skills = [...new Set(questions.map((question) => question.skill))]
  const parts = skills.map((skill) => ({ skill, items: shown.filter((question) => question.skill === skill) })).filter((part) => part.items.length > 0)
  return (
    <SectionSurface as="section" slot="result-map-card" aria-labelledby="exam-result-questions" data-part="map" className="@container flex h-full flex-col p-5 md:p-6">
      <ExamGroupHeading id="exam-result-questions" title={t('exam.result.questions')} />
      <div className="flex flex-col gap-5">
        <div data-filter-bar="">
          <ToggleGroup aria-label={t('exam.result.filter')} value={[filter]} onValueChange={(value: string[]) => value[0] !== undefined && setFilter(value[0] as OutcomeFilter)} className="flex-wrap">
            {OUTCOME_FILTERS.map((option) => (
              <ToggleGroupItem key={option} value={option}>
                {option === 'all' ? null : <span aria-hidden="true" className={cn('size-2 shrink-0 rounded-full', SWATCH[option])} />}
                {t(FILTER_LABEL[option])} {counts[option]}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
        {parts.length === 0 ? (
          <p className="type-body text-muted-foreground">{t('exam.result.noneInFilter')}</p>
        ) : (
          parts.map((part) => (
            <div key={part.skill} data-part="map/part" className="flex flex-col gap-2">
              {skills.length > 1 ? <h3 className="type-label text-muted-foreground">{t(SKILL_LABEL[part.skill])}</h3> : null}
              <ol className="flex flex-wrap gap-2">
                {part.items.map((question) => {
                  const outcome = outcomeOf(question)
                  return (
                    <li key={question.ref}>
                      <AppLink
                        {...review({ q: question.number, ...(filter === 'all' ? {} : { filter }) })}
                        aria-label={t('exam.result.openQuestionState', { number: question.number, outcome: t(OUTCOME_LABEL[outcome]) })}
                        className={buttonVariants({ variant: OUTCOME_VARIANT[outcome], size: 'icon-sm' })}
                      >
                        <span className="type-label tabular-nums">{question.number}</span>
                      </AppLink>
                    </li>
                  )
                })}
              </ol>
            </div>
          ))
        )}
      </div>
    </SectionSurface>
  )
}
