import { FileTextIcon, HeadphonesIcon } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { useT } from '@/shared/hooks/use-t'
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { AppLink, ExamPaper, sectionSurfaceClassName } from '@/shared/ui'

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
      <Icon data-icon="inline-start" aria-hidden="true" className="max-md:hidden" />
      {t(SKILL_LABEL[skill])}
    </Badge>
  )
}

export function ExamFormatCard({ format, part }: { format: ExamFormat; part: string }) {
  const t = useT()
  const text = useExamText()
  const label = t('exam.hub.sample.label', { format: format.name })
  const levels =
    format.levelMin === null || format.levelMax === null
      ? null
      : format.levelMin === format.levelMax
        ? t('exam.hub.level', { level: format.levelMin })
        : t('exam.hub.levels', { min: format.levelMin, max: format.levelMax })
  return (
    <li className="@container flex h-full w-82 shrink-0 flex-col large-type:max-md:w-84 md:w-auto">
      <AppLink
        to="/exams/formats/$formatId"
        params={{ formatId: format.id }}
        data-slot="section-surface"
        data-surface="tray"
        data-part={part}
        className={sectionSurfaceClassName({
          surface: 'tray',
          className:
            'group flex h-full items-start gap-3 rounded-4xl p-3 text-card-foreground transition duration-200 ease-out hover:border-ring hover:shadow-card-hover motion-safe:hover:-translate-y-0.5 motion-reduce:transition-none md:flex-row md:items-center md:gap-6 md:p-6',
        })}
      >
        <div aria-hidden="true" className="shrink-0 md:hidden">
          <ExamPaper part={`${part}/scl`} size="xs" lang={text.locale} label={label} />
        </div>
        <div className="shrink-0 max-md:hidden">
          <ExamPaper part={`${part}/scl`} size="sm" lang={text.locale} label={label} />
        </div>
        <span data-slot="exam-format-card-body" data-part={`${part}/stack`} className="flex min-w-0 flex-1 flex-col gap-2">
          <span data-part={`${part}/stack/h2`} className="text-balance type-heading text-foreground">{glueLastWord(format.name)}</span>
          {levels === null ? null : <span data-part={`${part}/stack/meta`} className="type-meta text-muted-foreground">{levels}</span>}
          {format.skills.length === 0 ? null : (
            <span data-part={`${part}/stack/cl`} className="flex flex-wrap gap-1.5 md:gap-2">
              {format.skills.map((skill, index) => (
                <SkillChip key={skill} skill={skill} part={`${part}/stack/cl/${nth('chip', index)}`} />
              ))}
            </span>
          )}
          <span data-part={`${part}/stack/meta-2`} className="mt-auto type-meta text-muted-foreground">{t('exam.hub.formatCount', { count: format.examCount })}</span>
          <span data-part={`${part}/stack/more`} className="type-label text-link">{t('exam.hub.seeFormat')} ›</span>
        </span>
      </AppLink>
    </li>
  )
}
