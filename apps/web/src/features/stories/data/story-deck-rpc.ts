import type { SupabaseClient } from '@supabase/supabase-js'

import type { DeckMatch } from '../domain/story-glossary'

export interface LinkedDeck {
  id: string
  name: string
  cardCount: number
  languageId: number
}

export interface StoryDecks {
  linked: LinkedDeck[]
  options: LinkedDeck[]
}

export interface DeckCard {
  id: string
  front: string
  meaning: string
  transcription: string | null
  partOfSpeechId: number | null
  deckName: string
  languageId: number
}

interface DeckRecord {
  id: string
  name: string
  card_count: number
  language_id: number
}

interface DeckMatchRecord {
  id: string
  start: number
  length: number
  meanings?: Record<string, string> | null
  transcription: string | null
  is_disabled: boolean
}

interface DeckCardRecord {
  id: string
  front: string
  meaning: string
  transcription: string | null
  part_of_speech_id: number | null
  deck_name: string
  language_id: number
}

function toDeck(record: DeckRecord): LinkedDeck {
  return { id: record.id, name: record.name, cardCount: Number(record.card_count), languageId: Number(record.language_id) }
}

export function storyDecksOf(data: { decks?: DeckRecord[]; deck_options?: DeckRecord[] }): StoryDecks {
  return { linked: (data.decks ?? []).map(toDeck), options: (data.deck_options ?? []).map(toDeck) }
}

export function deckMatchesOf(records: readonly DeckMatchRecord[] | undefined): DeckMatch[] {
  return (records ?? []).map((record) => ({
    id: record.id,
    start: record.start,
    length: record.length,
    meanings: record.meanings ?? {},
    transcription: record.transcription,
    isDisabled: record.is_disabled,
  }))
}

export async function setStoryDecks(client: SupabaseClient, storyId: string, deckIds: readonly string[]): Promise<{ decks: number; terms: number }> {
  const { data, error } = await client.rpc('fc_stories_set_story_decks', { p_story_id: storyId, p_deck_ids: deckIds })
  if (error) throw error
  const result = data as { decks: number; terms: number }
  return { decks: Number(result.decks), terms: Number(result.terms) }
}

export async function setDeckMatchDisabled(client: SupabaseClient, termId: string, isDisabled: boolean): Promise<void> {
  const { error } = await client.rpc('fc_stories_set_term_disabled', { p_id: termId, p_is_disabled: isDisabled })
  if (error) throw error
}

export async function findDeckCards(client: SupabaseClient, storyId: string, word: string): Promise<DeckCard[]> {
  const { data, error } = await client.rpc('fc_stories_find_deck_cards', { p_story_id: storyId, p_word: word })
  if (error) throw error
  return (data as DeckCardRecord[]).map((record) => ({
    id: record.id,
    front: record.front,
    meaning: record.meaning,
    transcription: record.transcription,
    partOfSpeechId: record.part_of_speech_id,
    deckName: record.deck_name,
    languageId: Number(record.language_id),
  }))
}
