import { FileTextIcon, HeadphonesIcon, SearchIcon } from 'lucide-react'
import { useMemo, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Tabs, TabsContent } from '@/components/ui/tabs'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { AppLink, ExamPaper } from '@/shared/ui'

import type { ExamFormat, PublishedExam } from '../data/exam-catalogue'
import type { ExamKind, Skill } from '../domain/exam-model'
import type { SkillFilterOption } from '../domain/exam-skill-filter'

import { BACK_LINK, BackLinkContent, EXAM_BENTO_CARD, EXAM_FLOAT_TRAY, EXAM_PAGE_SHELL, EXAM_STAGE_BAND, EXAM_STAGE_COLUMN, ExamFramedRowsSkeleton, ExamLoadError } from './exam-blocks'
import { ExamListCard } from './exam-list-row'
import { filterAndSortExams, type ExamListSort, type ExamStatusFilter } from '../domain/exam-list-filter'
import { ExamListToolbar } from './exam-list-toolbar'
import { SKILL_LABEL, useExamText } from './use-exam-text'
import { nth } from './use-part-names'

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

  if (status === 'loading' || status === 'error' || format === null) {
    return (
      <div className={EXAM_PAGE_SHELL}>
        <div className={EXAM_STAGE_COLUMN}>
          <section aria-labelledby="exam-list-title" data-part="band" className={EXAM_STAGE_BAND}>
            <div className="flex flex-col gap-3 px-4 pt-4 pb-6 md:px-10 md:pt-8 md:pb-10">
              <AppLink to="/exams" className={cn(BACK_LINK, 'self-start max-md:hidden')}>
                <BackLinkContent label={t('exam.hub.title')} />
              </AppLink>
              <h1 id="exam-list-title" data-part="h1" className="type-display text-foreground">
                {t('exam.list.title')}
              </h1>
            </div>
          </section>
        </div>
        <div className="mx-auto flex w-full max-w-312 flex-col gap-6 px-4 pt-6 md:px-6 md:pt-8">
          {status === 'loading' ? (
            <ExamFramedRowsSkeleton count={3} label={t('common.loading')} />
          ) : status === 'error' ? (
            <div className={EXAM_BENTO_CARD}>
              <ExamLoadError title="exam.list.errorTitle" online={props.online} onRetry={props.onRetry} />
            </div>
          ) : (
            <div className={EXAM_BENTO_CARD}>
              <Empty>
                <EmptyHeader>
                  <EmptyTitle>{t('exam.list.emptyTitle')}</EmptyTitle>
                  <EmptyDescription>{t('exam.hub.emptyBody')}</EmptyDescription>
                </EmptyHeader>
              </Empty>
            </div>
          )}
        </div>
      </div>
    )
  }

  const levels = levelsOf(t, format)
  return (
    <div className={EXAM_PAGE_SHELL}>
      <Tabs value={kind} onValueChange={(value: ExamKind) => props.onKindChange(value)} className="gap-0">
        <div className={EXAM_STAGE_COLUMN}>
          <section aria-labelledby="exam-list-title" data-part="band" className={EXAM_STAGE_BAND}>
            <div className="flex items-center justify-between gap-8 px-4 pt-4 pb-10 md:px-10 md:pt-8 md:pb-14">
              <div className="flex min-w-0 flex-1 flex-col gap-3">
                <AppLink to="/exams" className={cn(BACK_LINK, 'self-start max-md:hidden')}>
                  <BackLinkContent label={t('exam.hub.title')} />
                </AppLink>
                <div className="flex flex-col gap-1.5">
                  <h1 id="exam-list-title" data-part="h1" className="type-display text-foreground">
                    {format.name}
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
              <div className="hidden shrink-0 md:block">
                <ExamPaper size="sm" lang={text.locale} label={t('exam.hub.sample.label', { format: format.name })} />
              </div>
            </div>
          </section>
          <div className={EXAM_FLOAT_TRAY}>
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
          </div>
        </div>
        <div className="mx-auto flex w-full max-w-312 flex-col gap-4 px-4 pt-6 md:px-6 md:pt-8">
          {hasLocalFilter && exams.length > 0 ? (
            <p role="status" aria-live="polite" className="text-muted-foreground type-meta">
              {t('exam.list.showing', { shown: visibleExams.length, total: exams.length })}
            </p>
          ) : null}
          {KINDS.map((option) => (
            <TabsContent key={option} value={option}>
              {exams.length === 0 ? (
                <div className={EXAM_BENTO_CARD}>
                  <Empty>
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <FileTextIcon aria-hidden="true" />
                      </EmptyMedia>
                      <EmptyTitle>{t('exam.list.emptyTitle')}</EmptyTitle>
                      <EmptyDescription>{t(option === 'test' ? 'exam.list.emptyTest' : 'exam.list.emptyPractice')}</EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                </div>
              ) : visibleExams.length === 0 ? (
                <div className={EXAM_BENTO_CARD}>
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
                </div>
              ) : (
                <ul data-part={option === kind ? 'rows' : undefined} className="grid gap-4 md:grid-cols-2 md:*:last:odd:col-span-2">
                  {visibleExams.map((exam, index) => (
                    <ExamListCard key={exam.examId} item={exam} withFeatures part={option === kind ? `rows/${nth('row', index)}` : undefined} />
                  ))}
                </ul>
              )}
            </TabsContent>
          ))}
        </div>
      </Tabs>
    </div>
  )
}
