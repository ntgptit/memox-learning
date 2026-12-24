import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { StoryFilterSheet, type StoryShelfData } from '@/features/stories'
import { useFormFactor } from '@/shared/hooks/use-form-factor'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { AppLink } from '@/shared/ui'

import { countStoryFilters, withKind, withLevel, withStoryFilter, withTab, type ReadSearch, type ReadStoryFilter } from '../domain/read-search'
import type { ReadingModel } from '../screens/reading-model'

const ALL = 'all'
const TAB = 'relative flex h-9 items-center rounded-full px-4 type-label text-muted-foreground before:absolute before:inset-x-0 before:-inset-y-1 motion-safe:transition motion-safe:duration-150 motion-safe:ease-out hover:text-foreground max-md:flex-1 max-md:justify-center'
const ACTIVE_TAB = 'bg-segment-on text-foreground shadow-segment-on'

export function ReadingTabs({ tab, search }: { tab: ReadingModel['tab']; search: ReadSearch }) {
  const t = useT()
  const tabs = [
    { id: 'discover', label: t('read.tab.discover') },
    { id: 'library', label: t('read.tab.library') },
  ] as const
  return (
    <nav data-part="ph/seg" aria-label={t('read.tab.label')} className="flex h-11 shrink-0 rounded-full bg-chip p-1 inset-shadow-groove max-md:w-full">
      {tabs.map(({ id, label }) => (
        <AppLink key={id} to="/read" search={withTab(search, id)} replace aria-current={id === tab ? 'page' : undefined} className={cn(TAB, id === tab && ACTIVE_TAB)}>
          {label}
        </AppLink>
      ))}
    </nav>
  )
}

export interface ReadingFilterBarProps {
  model: ReadingModel
  search: ReadSearch
  storyFilter: ReadStoryFilter
  storyFacets: StoryShelfData | null
  onSearchChange: (search: ReadSearch) => void
}

export function ReadingFilterBar({ model, search, storyFilter, storyFacets, onSearchChange }: ReadingFilterBarProps) {
  const t = useT()
  const roomy = useFormFactor() === 'desktop'
  const levels = [{ value: ALL, label: t('read.level.all') }, ...model.levels.map((level) => ({ value: level, label: level }))]
  return (
    <div data-filter-bar="" className="flex min-w-0 scrollbar-none items-center gap-x-3 max-md:-mx-4 max-md:overflow-x-auto max-md:px-4 md:flex-wrap md:gap-x-6 md:gap-y-3">
      <ToggleGroup
        className="shrink-0 flex-nowrap"
        aria-label={t('read.kind.label')}
        value={[model.kind ?? ALL]}
        onValueChange={(value: string[]) => {
          const next = value[0]
          if (next !== undefined) onSearchChange(withKind(search, next === 'book' || next === 'story' ? next : null))
        }}
      >
        <ToggleGroupItem value={ALL}>{t('read.kind.all')}</ToggleGroupItem>
        <ToggleGroupItem value="book">{t('nav.ebooks')}</ToggleGroupItem>
        <ToggleGroupItem value="story">{t('nav.stories')}</ToggleGroupItem>
      </ToggleGroup>
      {model.levels.length < 2 && model.level === null ? null : (
        <div className="flex shrink-0 items-center gap-3">
          <span aria-hidden="true" className="text-muted-foreground type-label max-md:hidden">
            {t('read.level.label')}
          </span>
          <Select items={levels} value={model.level ?? ALL} onValueChange={(value: string | null) => onSearchChange(withLevel(search, value === null || value === ALL ? null : value))}>
            <SelectTrigger size="sm" aria-label={t('read.level.label')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {levels.map((level) => (
                  <SelectItem key={level.value} value={level.value}>
                    {level.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
      )}
      {model.kind !== 'story' || storyFacets === null ? null : (
        <StoryFilterSheet
          compact={!roomy}
          filter={storyFilter}
          activeCount={countStoryFilters(storyFilter)}
          tags={storyFacets.tags}
          languages={storyFacets.languages}
          onFilterChange={(filter) => onSearchChange(withStoryFilter(search, filter))}
          onClear={() => onSearchChange(withKind(search, 'story'))}
        />
      )}
    </div>
  )
}
