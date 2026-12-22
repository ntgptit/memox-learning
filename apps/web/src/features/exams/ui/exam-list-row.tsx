import { ChevronRightIcon, FileTextIcon, HeadphonesIcon } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { AppLink, BentoGridItem, MiniSheet, sectionSurfaceClassName } from '@/shared/ui'

import type { PublishedExam } from '../data/exam-catalogue'
import type { Skill } from '../domain/exam-model'

import { EXAM_ROW_LINK, ExamRowContent } from './exam-blocks'
import { partOf } from './use-part-names'
import { SKILL_LABEL, featuresLine, sizeLine } from './use-exam-text'

export type ExamListItem = Pick<PublishedExam, 'examId' | 'title' | 'sections' | 'questionCount' | 'features' | 'myAttempts' | 'myBest' | 'myOpenAttempts'>

const SKILL_STYLE: Readonly<Record<Skill, { variant: 'vocab' | 'exam'; tile: string; icon: typeof HeadphonesIcon }>> = {
  listening: { variant: 'vocab', tile: 'bg-pillar-vocab text-pillar-vocab-foreground', icon: HeadphonesIcon },
  reading: { variant: 'exam', tile: 'bg-pillar-exam text-pillar-exam-foreground', icon: FileTextIcon },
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

function ExamSkillBadges({ sections }: { sections: ExamListItem['sections'] }) {
  const t = useT()
  const skills = uniqueSkills(sections)
  if (skills.length === 0) return null
  return (
    <span className="flex shrink-0 flex-wrap items-center gap-1.5">
      {skills.map((skill) => {
        const style = SKILL_STYLE[skill]
        const Icon = style.icon
        return (
          <Badge key={skill} variant={style.variant}>
            <Icon data-icon="inline-start" aria-hidden="true" />
            {t(SKILL_LABEL[skill])}
          </Badge>
        )
      })}
    </span>
  )
}

function Trace({ item }: { item: ExamListItem }) {
  const t = useT()
  if (item.myOpenAttempts > 0) return <Badge variant="secondary">{t('exam.status.in_progress')}</Badge>
  if (item.myAttempts === 0) return <span className="inline-flex min-h-7 items-center type-meta text-muted-foreground">{t('exam.row.notStarted')}</span>
  const text = item.myBest === null ? t('exam.row.attempts', { count: item.myAttempts }) : t('exam.row.attemptsBest', { count: item.myAttempts, score: item.myBest.score, max: item.myBest.max })
  return <span className="inline-flex min-h-7 items-center type-meta text-muted-foreground tabular-nums">{text}</span>
}

export function ExamListRow({ item, withFeatures = false, chevron = withFeatures, part }: { item: ExamListItem; withFeatures?: boolean; chevron?: boolean; part?: string }) {
  const t = useT()
  const size = sizeLine(t, item.sections, item.questionCount)
  const features = withFeatures ? featuresLine(t, item.features) : ''
  return (
    <li className="min-w-0">
      <AppLink to="/exams/$examId" params={{ examId: item.examId }} data-part={part} className={EXAM_ROW_LINK}>
        <ExamRowContent
          part={part}
          lead={<ExamSkillLead sections={item.sections} />}
          title={item.title}
          badge={<ExamSkillBadges sections={item.sections} />}
          meta={features === '' ? size : t('exam.row.features', { size, features })}
          trailing={<Trace item={item} />}
          chevron={chevron}
        />
      </AppLink>
    </li>
  )
}

export function ExamListCard({ item, withFeatures = false, part }: { item: ExamListItem; withFeatures?: boolean; part?: string }) {
  const t = useT()
  const size = sizeLine(t, item.sections, item.questionCount)
  const features = withFeatures ? featuresLine(t, item.features) : ''
  const meta = features === '' ? size : t('exam.row.features', { size, features })
  return (
    <BentoGridItem as="li" className="h-full">
      <AppLink
        to="/exams/$examId"
        params={{ examId: item.examId }}
        data-slot="section-surface"
        data-surface="raised"
        data-part={part}
        className={sectionSurfaceClassName({
          radius: 'lg',
          className:
            'group/row flex h-full min-w-0 flex-col justify-between gap-4 p-5 transition duration-200 ease-out hover:border-ring hover:shadow-card-hover motion-safe:hover:-translate-y-0.5 motion-reduce:transition-none',
        })}
      >
        <span className="flex min-w-0 items-start gap-3.5">
          <span data-part={partOf(part, 'rlead')} className="shrink-0">
            <ExamSkillLead sections={item.sections} />
          </span>
          <span data-part={partOf(part, 'rb')} className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="flex min-w-0 items-start justify-between gap-2">
              <span data-part={partOf(part, 'rb/tt')} data-free-name="" className="min-w-0 truncate type-item text-foreground">{item.title}</span>
              <ExamSkillBadges sections={item.sections} />
            </span>
            <span data-part={partOf(part, 'rb/st')} className="type-meta text-muted-foreground">{meta}</span>
          </span>
        </span>
        <span data-part={partOf(part, 'end')} className="mt-auto flex min-h-7 items-center justify-between gap-3 border-t border-border/70 pt-3">
          <Trace item={item} />
          <ChevronRightIcon aria-hidden="true" data-part={partOf(part, 'go')} className="size-5 shrink-0 text-link motion-safe:transition-transform motion-safe:group-hover/row:translate-x-0.5" />
        </span>
      </AppLink>
    </BentoGridItem>
  )
}
