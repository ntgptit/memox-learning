import { FlameIcon } from 'lucide-react'
import { useIntl } from 'react-intl'

import { useT } from '@/shared/hooks/use-t'
import { AppLink } from '@/shared/ui'

import type { MyRemediation } from '../data/exam-class-heatmap'

import { EXAM_ROW_LINK, ExamGroupHeading, ExamRowContent, ExamRows } from './exam-blocks'

export function ExamHubRemediations({ items }: { items: readonly MyRemediation[] }) {
  const { formatDate } = useIntl()
  const t = useT()
  if (items.length === 0) return null
  return (
    <section aria-labelledby="exam-hub-remediations">
      <ExamGroupHeading id="exam-hub-remediations" title={t('exam.hub.remediationsTitle')} hint={t('exam.hub.remediationsHint')} />
      <ExamRows>
        {items.map((item) => {
          const facts = [item.className, t('exam.hub.remediationQuestions', { count: item.questionRefs.length })]
          if (item.dueAt !== null) facts.push(t('exam.hub.remediationDue', { date: formatDate(new Date(item.dueAt), { dateStyle: 'medium' }) }))
          return (
            <li key={item.id} className="min-w-0">
              <AppLink to="/exams/sprint" search={{ versionId: item.versionId, refs: item.questionRefs.join(','), examId: item.examId, title: item.title }} className={EXAM_ROW_LINK}>
                <ExamRowContent
                  lead={
                    <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-xl bg-pillar-class text-pillar-class-foreground">
                      <FlameIcon className="size-5" />
                    </span>
                  }
                  title={item.title}
                  meta={facts.join(' · ')}
                  chevron
                />
              </AppLink>
            </li>
          )
        })}
      </ExamRows>
    </section>
  )
}
