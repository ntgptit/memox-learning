import { SearchIcon, XIcon } from 'lucide-react'

import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useT } from '@/shared/hooks/use-t'
import { SectionSurface, StagePageShell } from '@/shared/ui'

import { SearchResultsPanel, type SearchResults } from './search-results'

export type { SearchResults } from './search-results'

export interface SearchViewProps {
  query: string
  onQueryChange: (query: string) => void
  scope: { inDeck: boolean } | null
  onScopeChange: (inDeck: boolean) => void
  results: SearchResults
}

export function SearchView({ query, onQueryChange, scope, onScopeChange, results }: SearchViewProps) {
  const t = useT()
  return (
    <StagePageShell
      band={
        <div className="px-4 pt-5 pb-6 md:px-10 md:pt-8 md:pb-8">
          <h1 data-part="h1" className="type-title text-foreground max-md:sr-only">
            {t('search.title')}
          </h1>
          <p className="type-meta text-muted-foreground md:hidden">{t('search.label')}</p>
        </div>
      }
      bodyClassName="max-w-240 gap-6 pt-6 md:pt-8"
    >
      <SectionSurface surface="tray" className="flex flex-col gap-4 p-4 md:p-6">
        <div role="search" data-part="field">
          <InputGroup data-part="field/fi">
            <InputGroupAddon>
              <SearchIcon aria-hidden="true" />
            </InputGroupAddon>
            <InputGroupInput
              type="text"
              data-part="field/fi/fv"
              enterKeyHint="search"
              autoFocus
              aria-label={t('search.label')}
              placeholder={t('search.placeholder')}
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
            />
            {query === '' ? null : (
              <InputGroupAddon align="inline-end">
                <InputGroupButton size="icon-sm" data-part="field/fi/i" aria-label={t('search.clear')} onClick={() => onQueryChange('')}>
                  <XIcon />
                </InputGroupButton>
              </InputGroupAddon>
            )}
          </InputGroup>
        </div>
        {scope === null ? null : (
          <ToggleGroup
            data-part="cl"
            data-filter-bar=""
            aria-label={t('search.scope.label')}
            value={[scope.inDeck ? 'deck' : 'all']}
            onValueChange={(value: string[]) => {
              if (value[0] !== undefined) onScopeChange(value[0] === 'deck')
            }}
            className="flex-wrap"
          >
            <ToggleGroupItem value="deck" data-part="cl/chip">
              {t('search.scope.deck')}
            </ToggleGroupItem>
            <ToggleGroupItem value="all" data-part="cl/chip-2">
              {t('search.scope.all')}
            </ToggleGroupItem>
          </ToggleGroup>
        )}
      </SectionSurface>
      <SearchResultsPanel results={results} query={query} />
    </StagePageShell>
  )
}
