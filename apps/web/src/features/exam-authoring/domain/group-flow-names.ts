import type { useT } from '@/shared/hooks/use-t'

import type { FlowStep } from './group-flow'
import type { TemplateGroup } from './group-flow'

export function stepName(t: ReturnType<typeof useT>, group: TemplateGroup, step: FlowStep): string {
  if (step.kind === 'audio') return t('admin.exams.flow.audio')
  if (step.kind === 'passage') return t('admin.exams.flow.passage')
  return t('admin.exams.flow.question', { number: group.questions[step.index]?.number ?? group.firstNumber + step.index })
}
