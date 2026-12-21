import { ArrowUpDownIcon, CheckIcon, ListFilterIcon, RotateCcwIcon, SearchIcon, XIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'

import type { ExamKind, Skill } from '../domain/exam-model'
import type { ExamListSort, ExamStatusFilter } from '../domain/exam-list-filter'
import type { SkillFilterOption } from '../domain/exam-skill-filter'

import { SKILL_LABEL } from './use-exam-text'
import { nth } from './use-part-names'

const KINDS: readonly ExamKind[] = ['test', 'practice']
const KIND_LABEL = { test: 'exam.kind.test', practice: 'exam.kind.practice' } as const
const SORT_OPTIONS: readonly ExamListSort[] = ['newest', 'oldest', 'progress', 'name']
const STATUS_OPTIONS: readonly ExamStatusFilter[] = ['all', 'inProgress', 'unstarted', 'done']
const ALL = 'all'

function SkillFilter({ options, skill, onSkillChange }: { options: readonly SkillFilterOption[]; skill: Skill | null; onSkillChange: (skill: Skill | null) => void }) {
  const t = useT()
  if (options.length === 0) return null
  return (
    <ToggleGroup aria-label={t('exam.list.filterLabel')} value={[skill ?? ALL]} onValueChange={(value: string[]) => value[0] !== undefined && onSkillChange(value[0] === ALL ? null : (value[0] as Skill))} className="flex-wrap">
      {options.map((option) => (
        <ToggleGroupItem key={option.skill ?? ALL} value={option.skill ?? ALL}>
          {option.skill === null ? t('exam.list.filterAll', { count: option.count }) : t('exam.list.filterSkill', { skill: t(SKILL_LABEL[option.skill]), count: option.count })}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

export interface ExamListToolbarProps {
  kindCounts: Readonly<Record<ExamKind, number>>
  skillOptions: readonly SkillFilterOption[]
  skill: Skill | null
  onSkillChange: (skill: Skill | null) => void
  query: string
  onQueryChange: (value: string) => void
  sort: ExamListSort
  onSortChange: (sort: ExamListSort) => void
  statusFilter: ExamStatusFilter
  onStatusFilterChange: (status: ExamStatusFilter) => void
  hasAnyFilter: boolean
  onResetFilters: () => void
}

export function ExamListToolbar(props: ExamListToolbarProps) {
  const t = useT()
  return (
    <div data-filter-bar="" className="flex flex-col gap-3 rounded-3xl border border-border bg-surface-raised p-4 shadow-popover-elevated md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TabsList aria-label={t('exam.list.kindTabs')} data-part="seg">
          {KINDS.map((option, index) => (
            <TabsTrigger key={option} value={option} data-part={`seg/${nth('a', index)}`}>
              {t('exam.list.kindTab', { kind: t(KIND_LABEL[option]), count: props.kindCounts[option] })}
            </TabsTrigger>
          ))}
        </TabsList>
        <div className="relative min-w-52 flex-1 sm:max-w-80">
          <SearchIcon aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={props.query}
            onChange={(event) => props.onQueryChange(event.target.value)}
            placeholder={t('exam.list.searchPlaceholder')}
            aria-label={t('exam.list.searchPlaceholder')}
            className="pr-10 pl-10"
          />
          {props.query !== '' ? (
            <Button
              type="button"
              variant="quiet"
              size="icon-sm"
              aria-label={t('exam.list.searchClear')}
              onClick={() => props.onQueryChange('')}
              className="absolute top-1/2 right-1.5 -translate-y-1/2"
            >
              <XIcon aria-hidden="true" className="size-4" />
            </Button>
          ) : null}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-3">
        <SkillFilter options={props.skillOptions} skill={props.skill} onSkillChange={props.onSkillChange} />
        <div className="flex flex-wrap items-center gap-1">
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  type="button"
                  variant={props.statusFilter !== 'all' ? 'ghost' : 'quiet'}
                  size="sm"
                  aria-label={t('exam.list.statusLabel')}
                />
              }
            >
              <ListFilterIcon data-icon="inline-start" aria-hidden="true" />
              {t(`exam.list.status.${props.statusFilter}`)}
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              {STATUS_OPTIONS.map((option) => (
                <DropdownMenuItem key={option} onClick={() => props.onStatusFilterChange(option)}>
                  <CheckIcon aria-hidden="true" className={cn('size-4', props.statusFilter === option ? 'opacity-100' : 'opacity-0')} />
                  {t(`exam.list.status.${option}`)}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={<Button type="button" variant="quiet" size="sm" aria-label={t('exam.list.sortLabel')} />}
            >
              <ArrowUpDownIcon data-icon="inline-start" aria-hidden="true" />
              {t(`exam.list.sort.${props.sort}`)}
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              {SORT_OPTIONS.map((option) => (
                <DropdownMenuItem key={option} onClick={() => props.onSortChange(option)}>
                  <CheckIcon aria-hidden="true" className={cn('size-4', props.sort === option ? 'opacity-100' : 'opacity-0')} />
                  {t(`exam.list.sort.${option}`)}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          {props.hasAnyFilter ? (
            <Button type="button" variant="ghost" size="sm" onClick={props.onResetFilters}>
              <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
              {t('exam.list.resetFilters')}
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  )
}
