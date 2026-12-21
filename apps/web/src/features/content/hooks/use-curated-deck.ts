import type { SupabaseClient } from '@supabase/supabase-js'
import { useCallback, useMemo } from 'react'

import { getCuratedDeck, type CuratedDeckDetail } from '../data/curated-decks-admin'
import { useServerRead } from '@/infrastructure/supabase/use-server-read'

export type CuratedDeckState = { status: 'loading' } | { status: 'error' } | { status: 'notFound' } | { status: 'ready'; deck: CuratedDeckDetail }

export function useCuratedDeck(deckId: string): { state: CuratedDeckState; reload: () => void } {
  const read = useCallback((client: SupabaseClient) => getCuratedDeck(client, deckId), [deckId])
  const { state: raw, reload } = useServerRead(read, 'the curated deck')
  const state = useMemo<CuratedDeckState>(() => (raw.status !== 'ready' ? raw : raw.value === null ? { status: 'notFound' } : { status: 'ready', deck: raw.value }), [raw])
  return { state, reload }
}
