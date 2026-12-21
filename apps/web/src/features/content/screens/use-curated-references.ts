import { useServerList } from '@/infrastructure/supabase/use-server-list'

import { listSources, listTags } from '../data/content-admin'
import { listLanguages } from '../data/curated-decks-admin'
import type { DeckDraft } from '../domain/curated-deck'

export function useCuratedReferences() {
  const languages = useServerList(listLanguages)
  const sources = useServerList(listSources)
  const tags = useServerList(listTags)
  const languageRows = languages.state.status === 'ready' ? languages.state.rows : []
  const sourceRows = sources.state.status === 'ready' ? sources.state.rows : []
  const tagRows = tags.state.status === 'ready' ? tags.state.rows : []
  return {
    languages: languageRows,
    languageName: (id: number) => languageRows.find((language) => language.id === id)?.name ?? '',
    sourceName: (id: string) => sourceRows.find((source) => source.id === id)?.name ?? '',
    tagNames: (ids: readonly string[]) => tagRows.filter((tag) => ids.includes(tag.id)).map((tag) => tag.name),
    sourcesFor: (keep: string | null) => sourceRows.filter((source) => !source.archived || source.id === keep),
    tagsFor: (keep: readonly string[]) => tagRows.filter((tag) => (!tag.archived && tag.kind !== 'skill') || keep.includes(tag.id)),
    blankDeck: (): DeckDraft => ({
      id: null,
      firstLanguageId: languageRows.find((language) => language.name === 'Korean')?.id ?? languageRows[0]?.id ?? 1,
      secondLanguageId: languageRows.find((language) => language.name === 'Vietnamese')?.id ?? languageRows[1]?.id ?? 2,
      firstName: '',
      secondName: '',
      description: '',
      sourceId: '',
      tagIds: [],
      parentId: null,
    }),
  }
}
