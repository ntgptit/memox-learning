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
const TAB = 'relative flex h-9 items-center rounded-full px-4 max-md:px-2 type-label whitespace-nowrap text-muted-foreground before:absolute before:inset-x-0 before:-inset-y-1 motion-safe:transition motion-safe:duration-150 motion-safe:ease-out hover:text-foreground max-md:flex-1 max-md:justify-center'
const ACTIVE_TAB = 'bg-segment-on text-foreground shadow-segment-on'

function ReadingTabs({ tab, search }: { tab: ReadingModel['tab']; search: ReadSearch }) {
  const t = useT()
  const tabs = [
    { id: 'discover', label: t('read.tab.discover') },
    { id: 'library', label: t('read.tab.library') },
  ] as const
  return (
    <nav data-part="ph/seg" aria-label={t('read.tab.label')} className="flex h-11 rounded-full bg-chip p-1 inset-shadow-groove max-md:min-w-0 max-md:flex-1">
      {tabs.map(({ id, label }) => (
        <AppLink key={id} to="/read" search={withTab(search, id)} replace aria-current={id === tab ? 'page' : undefined} className={cn(TAB, id === tab && ACTIVE_TAB)}>
          {label}
        </AppLink>
      ))}
    </nav>
  )
}

export interface ReadingToolsProps {
  model: ReadingModel
  search: ReadSearch
  storyFilter: ReadStoryFilter
  storyFacets: StoryShelfData | null
  onSearchChange: (search: ReadSearch) => void
}

interface PickerProps {
  label: string
  value: string
  options: { value: string; label: string }[]
  onChange: (value: string | null) => void
  className?: string
}

function Picker({ label, value, options, onChange, className }: PickerProps) {
  return (
    <Select items={options} value={value} onValueChange={(next: string | null) => onChange(next === ALL ? null : next)}>
      <SelectTrigger size="sm" aria-label={label} className={className}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}

export function ReadingTools({ model, search, storyFilter, storyFacets, onSearchChange }: ReadingToolsProps) {
  const t = useT()
  const roomy = useFormFactor() === 'desktop'
  const kinds = [
    { value: ALL, label: t('read.kind.all') },
    { value: 'book', label: t('nav.ebooks') },
    { value: 'story', label: t('nav.stories') },
  ]
  const levels = [{ value: ALL, label: t('read.level.all') }, ...model.levels.map((level) => ({ value: level, label: level }))]
  const chooseKind = (value: string | null) => onSearchChange(withKind(search, value === 'book' || value === 'story' ? value : null))
  const tabs = <ReadingTabs tab={model.tab} search={search} />
  const level =
    model.levels.length < 2 && model.level === null ? null : (
      <Picker label={t('read.level.label')} value={model.level ?? ALL} options={levels} onChange={(value) => onSearchChange(withLevel(search, value))} className={roomy ? undefined : 'min-w-0 flex-1'} />
    )
  const storySheet =
    model.kind !== 'story' || storyFacets === null ? null : (
      <StoryFilterSheet
        compact
        filter={storyFilter}
        activeCount={countStoryFilters(storyFilter)}
        tags={storyFacets.tags}
        languages={storyFacets.languages}
        onFilterChange={(filter) => onSearchChange(withStoryFilter(search, filter))}
        onClear={() => onSearchChange(withKind(search, 'story'))}
      />
    )
  if (!roomy) {
    return (
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          {tabs}
          {storySheet}
        </div>
        <div data-filter-bar="" className="flex items-center gap-2">
          <Picker label={t('read.kind.label')} value={model.kind ?? ALL} options={kinds} onChange={chooseKind} className="min-w-0 flex-1" />
          {level}
        </div>
      </div>
    )
  }
  return (
    <div data-filter-bar="" className="flex flex-wrap items-center gap-4">
      {tabs}
      <ToggleGroup aria-label={t('read.kind.label')} value={[model.kind ?? ALL]} onValueChange={(value: string[]) => value[0] !== undefined && chooseKind(value[0])}>
        {kinds.map((kind) => (
          <ToggleGroupItem key={kind.value} value={kind.value}>
            {kind.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      {level}
      {storySheet}
    </div>
  )
}
