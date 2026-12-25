import { FileTextIcon, HeadphonesIcon } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { AppLink, MiniSheet } from '@/shared/ui'

import type { PublishedExam } from '../data/exam-catalogue'
import type { Skill } from '../domain/exam-model'

import { EXAM_ROW_LINK, ExamRowContent } from './exam-blocks'
import { featuresLine, sizeLine } from './use-exam-text'

export type ExamListItem = Pick<PublishedExam, 'examId' | 'title' | 'sections' | 'questionCount' | 'features' | 'myAttempts' | 'myBest' | 'myOpenAttempts'>

const SKILL_STYLE: Readonly<Record<Skill, { tile: string; icon: typeof HeadphonesIcon }>> = {
  listening: { tile: 'bg-pillar-vocab text-pillar-vocab-foreground', icon: HeadphonesIcon },
  reading: { tile: 'bg-pillar-exam text-pillar-exam-foreground', icon: FileTextIcon },
}

function uniqueSkills(sections: ExamListItem['sections']): Skill[] {
  const seen = new Set<Skill>()
  for (const section of sections) seen.add(section.skill)
  return [...seen]
}

function ExamSkillLead({ sections }: { sections: ExamListItem['sections'] }) {
  const skills = uniqueSkills(sections)
  if (skills.length !== 1) return <MiniSheet />
  const only = skills[0]!
  if (only === 'reading') return <MiniSheet />
  const style = SKILL_STYLE[only]
  const Icon = style.icon
  return (
    <span aria-hidden="true" className={cn('grid size-11 shrink-0 place-items-center rounded-xl', style.tile)}>
      <Icon className="size-5" />
    </span>
  )
}

function Trace({ item }: { item: ExamListItem }) {
  const t = useT()
  if (item.myOpenAttempts > 0) return <Badge variant="secondary">{t('exam.status.in_progress')}</Badge>
  if (item.myAttempts === 0) return <span className="type-meta text-muted-foreground">{t('exam.row.notStarted')}</span>
  const text = item.myBest === null ? t('exam.row.attempts', { count: item.myAttempts }) : t('exam.row.attemptsBest', { count: item.myAttempts, score: item.myBest.score, max: item.myBest.max })
  return <span className="type-meta text-muted-foreground tabular-nums">{text}</span>
}

export function ExamListRow({ item, part, withFeatures = false }: { item: ExamListItem; part: string; withFeatures?: boolean }) {
  const t = useT()
  const size = sizeLine(t, item.sections, item.questionCount)
  const features = withFeatures ? featuresLine(t, item.features) : ''
  const meta = features === '' ? size : t('exam.row.features', { size, features })
  return (
    <li className="min-w-0">
      <AppLink to="/exams/$examId" params={{ examId: item.examId }} data-part={part} className={EXAM_ROW_LINK}>
        <ExamRowContent
          part={part}
          lead={<ExamSkillLead sections={item.sections} />}
          title={item.title}
          meta={meta}
          trailing={<Trace item={item} />}
          chevron
        />
      </AppLink>
    </li>
  )
}
