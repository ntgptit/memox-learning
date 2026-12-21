import { useMemo, useState } from 'react'

import { useDeckList } from '@/features/catalogue'
import { listLibrary } from '@/features/curated'
import { useLocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useServerRead } from '@/infrastructure/supabase/use-server-read'
import { useOnlineStatus } from '@/shared/hooks/use-online-status'

import type { CuratedLibraryViewProps } from '../ui/curated-library-view'
import { libraryTags, libraryTiles } from './curated-model'

export function useLanguageCodes(): ReadonlyMap<number, string> {
  const list = useDeckList(useLocalDatabase())
  return useMemo(() => new Map((list.status === 'ready' ? list.data.languages : []).map((language) => [Number(language.id), language.code])), [list])
}

export function useCuratedLibraryPage(): CuratedLibraryViewProps {
  const { state, reload } = useServerRead(listLibrary, 'the curated library')
  const codes = useLanguageCodes()
  const online = useOnlineStatus()
  const [tag, setTag] = useState<string | null>(null)
  const library = state.status === 'ready' ? state.value : null
  const tags = useMemo(() => (library === null ? [] : libraryTags(library)), [library])
  const chosen = tag !== null && tags.includes(tag) ? tag : null
  const tiles = useMemo(() => (library === null ? [] : libraryTiles(library, codes, chosen)), [library, codes, chosen])
  return { status: state.status, offline: !online, onRetry: reload, tiles, tags, tag: chosen, onTagChange: setTag }
}
