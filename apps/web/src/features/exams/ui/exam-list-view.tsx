import { FileTextIcon, HeadphonesIcon, SearchIcon } from 'lucide-react'
import { useMemo, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent } from '@/components/ui/tabs'
import { useT } from '@/shared/hooks/use-t'
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { cn } from '@/shared/lib/utils'
import {
  AppLink,
  BentoGrid,
  CoverIllustration,
  EMPTY_STATE_ILLUSTRATION,
  ExamPaper,
  SectionSurface,
  StagePageShell,
} from '@/shared/ui'

import type { ExamFormat, PublishedExam } from '../data/exam-catalogue'
import { filterAndSortExams, type ExamListSort, type ExamStatusFilter } from '../domain/exam-list-filter'
import type { ExamKind, Skill } from '../domain/exam-model'
import type { SkillFilterOption } from '../domain/exam-skill-filter'

import { BACK_LINK, BackLinkContent, ExamLoadError, ExamRowsSkeleton } from './exam-blocks'
import { ExamListCard } from './exam-list-row'
import { ExamListToolbar } from './exam-list-toolbar'
import { nth } from './use-part-names'
import { SKILL_LABEL, useExamText } from './use-exam-text'

const SKILL_ICON = { listening: HeadphonesIcon, reading: FileTextIcon } as const
const KINDS: readonly ExamKind[] = ['test', 'practice']

export interface ExamListViewProps {
  status: 'loading' | 'error' | 'ready'
  online: boolean
  onRetry: () => void
  format: ExamFormat | null
  exams: readonly PublishedExam[]
  kindCounts: Readonly<Record<ExamKind, number>>
  kind: ExamKind
  onKindChange: (kind: ExamKind) => void
  skillOptions: readonly SkillFilterOption[]
  skill: Skill | null
  onSkillChange: (skill: Skill | null) => void
}

function levelsOf(t: ReturnType<typeof useT>, format: ExamFormat): string | undefined {
  if (format.levelMin === null || format.levelMax === null) return undefined
  return format.levelMin === format.levelMax ? t('exam.hub.level', { level: format.levelMin }) : t('exam.hub.levels', { min: format.levelMin, max: format.levelMax })
}

export function ExamListView(props: ExamListViewProps) {
  const t = useT()
  const text = useExamText()
  const { status, format, exams, kind, kindCounts } = props
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<ExamListSort>('newest')
  const [statusFilter, setStatusFilter] = useState<ExamStatusFilter>('all')

  const visibleExams = useMemo(() => filterAndSortExams(exams, query, statusFilter, sort, text.locale), [exams, query, statusFilter, sort, text.locale])
  const hasLocalFilter = query.trim() !== '' || statusFilter !== 'all'
  const hasAnyFilter = hasLocalFilter || props.skill !== null
  const resetFilters = () => {
    setQuery('')
    setStatusFilter('all')
    if (props.skill !== null) props.onSkillChange(null)
  }

  if (status === 'loading') {
    return (
      <StagePageShell
        launchState="loading"
        ariaBusy
        tone="exam"
        bandClassName="px-4 pt-4 pb-10 md:px-10 md:pt-8 md:pb-14"
        band={
          <div className="flex flex-col gap-3">
            <AppLink to="/exams" className={cn(BACK_LINK, 'self-start max-md:hidden')}>
              <BackLinkContent label={t('exam.hub.title')} />
            </AppLink>
            <div aria-hidden="true" className="flex flex-col gap-2">
              <Skeleton className="h-9 w-56" />
              <Skeleton className="h-5 w-32" />
            </div>
          </div>
        }
        tray={
          <SectionSurface surface="tray" aria-hidden="true" className="flex flex-col gap-3 p-4 md:p-5">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-9 w-2/3" />
          </SectionSurface>
        }
        bodyClassName="gap-6 pt-6 md:pt-8"
      >
        <SectionSurface className="p-5 md:p-6">
          <ExamRowsSkeleton rows={3} label={t('common.loading')} />
        </SectionSurface>
      </StagePageShell>
    )
  }

  if (status === 'error' || format === null) {
    return (
      <StagePageShell
        launchState={status}
        tone="exam"
        bandClassName="px-4 pt-4 pb-6 md:px-10 md:pt-8 md:pb-10"
        band={
          <div className="flex flex-col gap-3">
            <AppLink to="/exams" className={cn(BACK_LINK, 'self-start max-md:hidden')}>
              <BackLinkContent label={t('exam.hub.title')} />
            </AppLink>
            <h1 id="exam-list-title" data-part="h1" className="type-display text-foreground">
              {t('exam.list.title')}
            </h1>
          </div>
        }
        bodyClassName="gap-6 pt-6 md:pt-8"
      >
        {status === 'error' ? (
          <SectionSurface className="p-5 md:p-6">
            <ExamLoadError title="exam.list.errorTitle" online={props.online} onRetry={props.onRetry} />
          </SectionSurface>
        ) : (
          <SectionSurface className="p-6 md:p-10">
            <Empty>
              <EmptyHeader>
                <EmptyMedia>
                  <CoverIllustration illustrationKey={EMPTY_STATE_ILLUSTRATION['ST-C-EXAM-LIST-EMPTY']} seed="ST-C-EXAM-LIST-EMPTY" className="size-28" />
                </EmptyMedia>
                <EmptyTitle>{t('exam.list.emptyTitle')}</EmptyTitle>
                <EmptyDescription>{t('exam.hub.emptyBody')}</EmptyDescription>
              </EmptyHeader>
            </Empty>
          </SectionSurface>
        )}
      </StagePageShell>
    )
  }

  const levels = levelsOf(t, format)
  const sampleLabel = t('exam.hub.sample.label', { format: format.name })
  return (
    <Tabs value={kind} onValueChange={(value: ExamKind) => props.onKindChange(value)} className="flex flex-1 flex-col gap-0">
      <StagePageShell
        launchState="ready"
        tone="exam"
        bandClassName="px-4 pt-4 pb-10 md:px-10 md:pt-8 md:pb-14"
        band={
          <div className="flex items-start justify-between gap-4 md:items-center md:gap-8">
            <div className="flex min-w-0 flex-1 flex-col gap-3">
              <AppLink to="/exams" className={cn(BACK_LINK, 'self-start max-md:hidden')}>
                <BackLinkContent label={t('exam.hub.title')} />
              </AppLink>
              <div className="flex flex-col gap-1.5">
                <h1 id="exam-list-title" data-part="h1" data-free-name="" className="break-keep type-display text-foreground">
                  {glueLastWord(format.name)}
                </h1>
                {levels === undefined ? null : <p data-part="lead" className="type-lead text-muted-foreground">{levels}</p>}
              </div>
              {format.skills.length === 0 ? null : (
                <ul data-part="cl" className="flex flex-wrap gap-2">
                  {format.skills.map((skill, index) => {
                    const Icon = SKILL_ICON[skill]
                    return (
                      <li key={skill} data-part={`cl/${nth('chip', index)}`}>
                        <Badge variant="secondary">
                          <Icon data-icon="inline-start" aria-hidden="true" />
                          {t(SKILL_LABEL[skill])}
                        </Badge>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
            <div aria-hidden="true" className="shrink-0 large-type:max-sm:hidden md:hidden">
              <ExamPaper size="xs" lang={text.locale} label={sampleLabel} />
            </div>
            <div className="hidden shrink-0 md:block">
              <ExamPaper size="sm" lang={text.locale} label={sampleLabel} />
            </div>
          </div>
        }
        tray={
          <ExamListToolbar
            kindCounts={kindCounts}
            skillOptions={props.skillOptions}
            skill={props.skill}
            onSkillChange={props.onSkillChange}
            query={query}
            onQueryChange={setQuery}
            sort={sort}
            onSortChange={setSort}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            hasAnyFilter={hasAnyFilter}
            onResetFilters={resetFilters}
          />
        }
        bodyClassName="gap-4 pt-6 md:pt-8"
      >
        {hasLocalFilter && exams.length > 0 ? (
          <p role="status" aria-live="polite" className="text-muted-foreground type-meta">
            {t('exam.list.showing', { shown: visibleExams.length, total: exams.length })}
          </p>
        ) : null}
        {KINDS.map((option) => (
          <TabsContent key={option} value={option}>
            {exams.length === 0 ? (
              <SectionSurface className="p-6 md:p-10">
                <Empty>
                  <EmptyHeader>
                    <EmptyMedia>
                      <CoverIllustration illustrationKey={EMPTY_STATE_ILLUSTRATION['ST-C-EXAM-LIST-EMPTY']} seed={`ST-C-EXAM-LIST-EMPTY:${option}`} className="size-28" />
                    </EmptyMedia>
                    <EmptyTitle>{t('exam.list.emptyTitle')}</EmptyTitle>
                    <EmptyDescription>{t(option === 'test' ? 'exam.list.emptyTest' : 'exam.list.emptyPractice')}</EmptyDescription>
                  </EmptyHeader>
                </Empty>
              </SectionSurface>
            ) : visibleExams.length === 0 ? (
              <SectionSurface className="p-6 md:p-10">
                <Empty>
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <SearchIcon aria-hidden="true" />
                    </EmptyMedia>
                    <EmptyTitle>{t('exam.list.noMatchTitle')}</EmptyTitle>
                    <EmptyDescription>{t('exam.list.noMatchBody')}</EmptyDescription>
                  </EmptyHeader>
                  <EmptyContent>
                    <Button type="button" variant="outline" onClick={resetFilters}>
                      {t('exam.list.resetFilters')}
                    </Button>
                  </EmptyContent>
                </Empty>
              </SectionSurface>
            ) : (
              <BentoGrid as="ul" columns={2} stretchOddLast data-part={option === kind ? 'rows' : undefined} className="md:grid-cols-2 md:*:last:odd:col-span-2">
                {visibleExams.map((exam, index) => (
                  <ExamListCard key={exam.examId} item={exam} withFeatures part={option === kind ? `rows/${nth('row', index)}` : undefined} />
                ))}
              </BentoGrid>
            )}
          </TabsContent>
        ))}
      </StagePageShell>
    </Tabs>
  )
}
