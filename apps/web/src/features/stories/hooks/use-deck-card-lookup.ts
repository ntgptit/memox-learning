import { useState } from 'react'

import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { createLogger } from '@/shared/logging/logger'

import { findDeckCards, type DeckCard } from '../data/story-deck-rpc'

const log = createLogger('story-deck-card-lookup')

export type DeckCardLookup = { status: 'idle' } | { status: 'loading' } | { status: 'error' } | { status: 'ready'; word: string; cards: DeckCard[] }

export function useDeckCardLookup(storyId: string) {
  const [lookup, setLookup] = useState<DeckCardLookup>({ status: 'idle' })
  const search = async (word: string) => {
    const client = getSupabaseClient()
    if (client === null || word.trim() === '') return
    setLookup({ status: 'loading' })
    try {
      setLookup({ status: 'ready', word, cards: await findDeckCards(client, storyId, word) })
    } catch (error) {
      log.warn('looking a word up in the linked decks failed', error)
      setLookup({ status: 'error' })
    }
  }
  return { lookup, search: (word: string) => void search(word) }
}
