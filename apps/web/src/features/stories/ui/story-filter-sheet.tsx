import { ListFilterIcon, SearchIcon } from 'lucide-react'
import { useId } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useIsMobile } from '@/shared/hooks/use-mobile'
import { useT } from '@/shared/hooks/use-t'

import type { StoryFacets, StoryTag } from '../data/story-repository'
import type { CatalogueFilter } from '../domain/story-catalogue'

const ALL = 'all'

export interface StoryFilterSheetProps {
  filter: CatalogueFilter
  activeCount: number
  tags: readonly StoryTag[]
  languages: StoryFacets['languages']
  onFilterChange: (filter: CatalogueFilter) => void
  onClear: () => void
  compact?: boolean
}

export function StoryFilterSheet({ filter, activeCount, tags, languages, onFilterChange, onClear, compact = false }: StoryFilterSheetProps) {
  const t = useT()
  const isMobile = useIsMobile()
  const searchId = useId()
  const learnableId = useId()
  const set = (change: Partial<CatalogueFilter>) => onFilterChange({ ...filter, ...change })
  const label = activeCount === 0 ? t('story.filter.label') : t('story.filter.labelActive', { count: activeCount })
  return (
    <Sheet>
      {compact ? (
        <SheetTrigger render={<Button variant="quiet" size="icon" className="relative" aria-label={label} />}>
          <ListFilterIcon aria-hidden="true" />
          {activeCount === 0 ? null : (
            <span className="absolute -top-1 -right-1 rounded-full bg-background p-0.5">
              <span data-chip="" className="grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 type-label text-accent-foreground tabular-nums">
                {activeCount}
              </span>
            </span>
          )}
        </SheetTrigger>
      ) : (
        <SheetTrigger render={<Button variant="outline" size="sm" aria-label={label} />}>
          <ListFilterIcon data-icon="inline-start" aria-hidden="true" />
          {t('story.filter.label')}
          {activeCount === 0 ? null : <Badge variant="secondary">{activeCount}</Badge>}
        </SheetTrigger>
      )}
      <SheetContent side={isMobile ? 'bottom' : 'right'} closeLabel={t('common.close')}>
        <SheetHeader>
          <SheetTitle>{t('story.filter.label')}</SheetTitle>
        </SheetHeader>
        <div className="flex flex-col gap-6 overflow-y-auto px-4 pb-6">
          <Field>
            <FieldLabel htmlFor={searchId}>{t('story.filter.search')}</FieldLabel>
            <InputGroup>
              <InputGroupAddon>
                <SearchIcon aria-hidden="true" />
              </InputGroupAddon>
              <InputGroupInput id={searchId} type="search" value={filter.query} onChange={(event) => set({ query: event.target.value })} />
            </InputGroup>
          </Field>
          {tags.length === 0 ? null : (
            <FieldSet>
              <FieldLegend variant="label">{t('story.filter.tag')}</FieldLegend>
              <ToggleGroup value={[filter.tagId ?? ALL]} onValueChange={(value: string[]) => value[0] !== undefined && set({ tagId: value[0] === ALL ? null : value[0] })} className="flex-wrap">
                <ToggleGroupItem value={ALL}>{t('story.filter.allTags')}</ToggleGroupItem>
                {tags.map((tag) => (
                  <ToggleGroupItem key={tag.id} value={tag.id}>
                    {tag.name}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </FieldSet>
          )}
          {languages.length < 2 ? null : (
            <FieldSet>
              <FieldLegend variant="label">{t('story.filter.language')}</FieldLegend>
              <ToggleGroup
                value={[filter.languageId === null ? ALL : String(filter.languageId)]}
                onValueChange={(value: string[]) => value[0] !== undefined && set({ languageId: value[0] === ALL ? null : Number(value[0]) })}
                className="flex-wrap"
              >
                <ToggleGroupItem value={ALL}>{t('story.filter.allLanguages')}</ToggleGroupItem>
                {languages.map((language) => (
                  <ToggleGroupItem key={language.id} value={String(language.id)}>
                    {language.name}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </FieldSet>
          )}
          <Field orientation="horizontal">
            <Checkbox id={learnableId} checked={filter.learnableOnly} onCheckedChange={(checked) => set({ learnableOnly: checked === true })} />
            <FieldLabel htmlFor={learnableId}>{t('story.filter.learnable')}</FieldLabel>
          </Field>
          {activeCount === 0 ? null : (
            <Button variant="outline" className="self-start" onClick={onClear}>
              {t('story.filter.clear')}
            </Button>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
