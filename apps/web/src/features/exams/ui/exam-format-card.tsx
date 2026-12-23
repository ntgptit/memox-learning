import { ChevronRightIcon } from 'lucide-react'

import { Skeleton } from '@/components/ui/skeleton'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { AppLink } from '@/shared/ui'

import type { ExamFormat } from '../data/exam-catalogue'

import { AnswerSheet, WritingSheet } from './exam-format-sheets'
import { SKILL_LABEL, type Translate } from './use-exam-text'

const WRITING_FORMAT_CODE = 'topik-ii'
const DELIVERY_AT_END = /^(.*\S)\s+(\([^()]+\))$/u

function levelsOf(t: Translate, { levelMin, levelMax }: ExamFormat): string | null {
  if (levelMin === null || levelMax === null) return null
  return levelMin === levelMax ? t('exam.hub.level', { level: levelMin }) : t('exam.hub.levels', { min: levelMin, max: levelMax })
}

function headingOf(t: Translate, format: ExamFormat): { title: string; levels: string | null } {
  const levels = levelsOf(t, format)
  const [, title, delivery] = DELIVERY_AT_END.exec(format.name) ?? []
  if (levels === null || title === undefined || delivery === undefined) return { title: format.name, levels }
  return { title, levels: `${levels} ${delivery}` }
}

export function ExamFormatCard({ format, part }: { format: ExamFormat; part: string }) {
  const t = useT()
  const writing = format.code === WRITING_FORMAT_CODE
  const Sheet = writing ? WritingSheet : AnswerSheet
  const { title, levels } = headingOf(t, format)
  const skills = format.skills.length === 0 ? null : format.skills.map((skill) => t(SKILL_LABEL[skill])).join(', ')
  return (
    <li className="@container min-w-0">
      <AppLink
        to="/exams/formats/$formatId"
        params={{ formatId: format.id }}
        data-part={part}
        className={cn(
          'flex h-full min-h-55 flex-col justify-between gap-4 rounded-4xl p-4 text-foreground transition duration-200 ease-out hover:shadow-card-hover motion-safe:hover:-translate-y-0.5 motion-reduce:transition-none',
          '@3xs:flex-row @3xs:items-center @3xs:max-md:min-h-34 large-type:flex-row large-type:items-center large-type:max-md:min-h-34 md:min-h-51 md:p-6 lg:px-8 lg:py-7',
          writing ? 'bg-accent' : 'bg-pillar-exam',
        )}
      >
        <span data-part={`${part}/stack`} className="flex min-w-0 flex-col items-start @3xs:max-md:justify-center md:self-stretch">
          <span data-part={`${part}/stack/h2`} className="break-keep type-title md:max-lg:type-heading">{title}</span>
          {levels === null && skills === null ? null : (
            <span data-part={`${part}/stack/meta`} className="type-meta text-muted-foreground md:mt-1 md:type-body">
              {levels === null ? null : <span className="max-lg:block">{levels}</span>}
              {levels === null || skills === null ? null : <span className="max-lg:hidden">. </span>}
              {skills === null ? null : <span className="max-lg:block">{skills}</span>}
            </span>
          )}
          <span data-part={`${part}/stack/meta-2`} className="type-body text-muted-foreground max-md:hidden">{t('exam.hub.formatCount', { count: format.examCount })}</span>
          <span data-part={`${part}/stack/more`} className="mt-auto inline-flex items-center gap-1 pt-2 type-item text-accent-foreground max-md:hidden">
            <span>{t('exam.hub.seeFormat')}</span>
            <ChevronRightIcon aria-hidden="true" className="size-4.5" />
          </span>
        </span>
        <Sheet part={`${part}/scl`} className="h-26 self-end @3xs:self-center large-type:self-center md:@xs:h-40 large-type:md:h-40" />
      </AppLink>
    </li>
  )
}

export function ExamFormatCardSkeleton() {
  return (
    <li className="min-w-0">
      <Skeleton className="h-55 md:h-51" />
    </li>
  )
}
