import { FileTextIcon, HeadphonesIcon } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { useT } from '@/shared/hooks/use-t'
import { AppLink, ExamPaper, ObjectCompact } from '@/shared/ui'

import type { ExamFormat } from '../data/exam-catalogue'
import type { Skill } from '../domain/exam-model'

import { nth } from './use-part-names'
import { SKILL_LABEL, useExamText } from './use-exam-text'

const SKILL_ICON = { listening: HeadphonesIcon, reading: FileTextIcon } as const

function SkillChip({ skill, part }: { skill: Skill; part: string }) {
  const t = useT()
  const Icon = SKILL_ICON[skill]
  return (
    <Badge variant="secondary" data-part={part}>
      <Icon data-icon="inline-start" aria-hidden="true" />
      {t(SKILL_LABEL[skill])}
    </Badge>
  )
}

export function ExamFormatCard({ format, part }: { format: ExamFormat; part: string }) {
  const t = useT()
  const text = useExamText()
  const levels =
    format.levelMin === null || format.levelMax === null
      ? null
      : format.levelMin === format.levelMax
        ? t('exam.hub.level', { level: format.levelMin })
        : t('exam.hub.levels', { min: format.levelMin, max: format.levelMax })
  const sheet = () => (
    <ExamPaper
      part={`${part}/scl`}
      size="sm"
      lang={text.locale}
      label={t('exam.hub.sample.label', { format: format.name })}
    />
  )
  return (
    <li className="flex h-full w-78 shrink-0 flex-col large-type:max-md:w-82 md:w-auto">
      <AppLink
        to="/exams/formats/$formatId"
        params={{ formatId: format.id }}
        data-part={part}
        className="group flex h-full items-center gap-3 rounded-4xl border border-border bg-surface-raised p-4 text-card-foreground shadow-popover-elevated transition duration-200 ease-out hover:border-ring hover:shadow-card-hover motion-safe:hover:-translate-y-0.5 motion-reduce:transition-none md:flex-row md:items-center md:gap-6 md:p-6"
      >
        <div className="flex h-16 w-16 shrink-0 items-center justify-center md:hidden">
          <ObjectCompact fit="small">{sheet()}</ObjectCompact>
        </div>
        <div className="shrink-0 max-md:hidden">{sheet()}</div>
        <span data-slot="exam-format-card-body" data-part={`${part}/stack`} className="flex min-w-0 flex-1 flex-col gap-2">
          <span data-part={`${part}/stack/h2`} className="text-balance type-heading text-foreground">{format.name}</span>
          {levels === null ? null : <span data-part={`${part}/stack/meta`} className="type-meta text-muted-foreground">{levels}</span>}
          {format.skills.length === 0 ? null : (
            <span data-part={`${part}/stack/cl`} className="flex flex-wrap gap-2">
              {format.skills.map((skill, index) => (
                <SkillChip key={skill} skill={skill} part={`${part}/stack/cl/${nth('chip', index)}`} />
              ))}
            </span>
          )}
          <span data-part={`${part}/stack/meta-2`} className="type-meta text-muted-foreground">{t('exam.hub.formatCount', { count: format.examCount })}</span>
          <span data-part={`${part}/stack/more`} className="type-label text-link">{t('exam.hub.seeFormat')} ›</span>
        </span>
      </AppLink>
    </li>
  )
}
