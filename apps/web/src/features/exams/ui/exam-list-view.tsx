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
import { AppLink, CoverIllustration, EMPTY_STATE_ILLUSTRATION, ExamPaper } from '@/shared/ui'

import type { ExamFormat, PublishedExam } from '../data/exam-catalogue'
import { filterAndSortExams, type ExamListSort, type ExamStatusFilter } from '../domain/exam-list-filter'
import type { ExamKind, Skill } from '../domain/exam-model'
import type { SkillFilterOption } from '../domain/exam-skill-filter'

import { BACK_LINK, BackLinkContent, EXAM_FLAT_COLUMN, EXAM_FLAT_SHELL, ExamLoadError, ExamRows, ExamRowsSkeleton } from './exam-blocks'
import { ExamListRow } from './exam-list-row'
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
      <div data-launch-state="loading" aria-busy="true" className={EXAM_FLAT_SHELL}>
        <div className={EXAM_FLAT_COLUMN}>
          <div className="flex flex-col gap-3">
            <AppLink to="/exams" className={cn(BACK_LINK, 'self-start max-md:hidden')}>
              <BackLinkContent label={t('exam.hub.title')} />
            </AppLink>
            <div aria-hidden="true" className="flex flex-col gap-2">
              <Skeleton className="h-9 w-56" />
              <Skeleton className="h-5 w-32" />
            </div>
          </div>
          <div aria-hidden="true" className="flex flex-col gap-3">
            <Skeleton className="h-11 w-64 max-w-full" />
            <Skeleton className="h-9 w-48" />
          </div>
          <ExamRowsSkeleton rows={3} label={t('common.loading')} />
        </div>
      </div>
    )
  }

  if (status === 'error' || format === null) {
    return (
      <div data-launch-state={status} className={EXAM_FLAT_SHELL}>
        <div className={EXAM_FLAT_COLUMN}>
          <div className="flex flex-col gap-3">
            <AppLink to="/exams" className={cn(BACK_LINK, 'self-start max-md:hidden')}>
              <BackLinkContent label={t('exam.hub.title')} />
            </AppLink>
            <h1 id="exam-list-title" data-part="h1" className="type-display text-foreground">
              {t('exam.list.title')}
            </h1>
          </div>
          {status === 'error' ? (
            <ExamLoadError title="exam.list.errorTitle" online={props.online} onRetry={props.onRetry} />
          ) : (
            <Empty className="py-6 md:py-10">
              <EmptyHeader>
                <EmptyMedia>
                  <CoverIllustration illustrationKey={EMPTY_STATE_ILLUSTRATION['ST-C-EXAM-LIST-EMPTY']} seed="ST-C-EXAM-LIST-EMPTY" className="size-28" />
                </EmptyMedia>
                <EmptyTitle>{t('exam.list.emptyTitle')}</EmptyTitle>
                <EmptyDescription>{t('exam.hub.emptyBody')}</EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
        </div>
      </div>
    )
  }

  const levels = levelsOf(t, format)
  const sampleLabel = t('exam.hub.sample.label', { format: format.name })
  return (
    <Tabs value={kind} onValueChange={(value: ExamKind) => props.onKindChange(value)} className="flex flex-1 flex-col gap-0">
      <div data-launch-state="ready" className={EXAM_FLAT_SHELL}>
        <div className={EXAM_FLAT_COLUMN}>
          <header className="flex items-start justify-between gap-4 md:items-center md:gap-8">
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
            <div className="hidden shrink-0 lg:block large-type:hidden">
              <ExamPaper size="sm" lang={text.locale} label={sampleLabel} />
            </div>
          </header>

          <section aria-label={format.name} className="flex min-w-0 flex-col gap-4 md:gap-5">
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
            {hasLocalFilter && exams.length > 0 ? (
              <p role="status" aria-live="polite" className="text-muted-foreground type-meta">
                {t('exam.list.showing', { shown: visibleExams.length, total: exams.length })}
              </p>
            ) : null}
            {KINDS.map((option) => (
              <TabsContent key={option} value={option}>
                {exams.length === 0 ? (
                  <Empty className="py-6 md:py-10">
                    <EmptyHeader>
                      <EmptyMedia>
                        <CoverIllustration illustrationKey={EMPTY_STATE_ILLUSTRATION['ST-C-EXAM-LIST-EMPTY']} seed={`ST-C-EXAM-LIST-EMPTY:${option}`} className="size-28" />
                      </EmptyMedia>
                      <EmptyTitle>{t('exam.list.emptyTitle')}</EmptyTitle>
                      <EmptyDescription>{t(option === 'test' ? 'exam.list.emptyTest' : 'exam.list.emptyPractice')}</EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                ) : visibleExams.length === 0 ? (
                  <Empty className="py-6 md:py-10">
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
                ) : (
                  <ExamRows data-part={option === kind ? 'rows' : undefined}>
                    {visibleExams.map((exam, index) => (
                      <ExamListRow key={exam.examId} item={exam} withFeatures part={option === kind ? `rows/${nth('row', index)}` : `rows-idle/${nth('row', index)}`} />
                    ))}
                  </ExamRows>
                )}
              </TabsContent>
            ))}
          </section>
        </div>
      </div>
    </Tabs>
  )
}
