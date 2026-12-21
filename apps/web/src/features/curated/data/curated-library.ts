import type { SupabaseClient } from '@supabase/supabase-js'

export interface CuratedTag {
  kind: string
  name: string
}

export interface LibraryDeck {
  id: string
  firstLanguageId: number
  secondLanguageId: number
  firstName: string
  secondName: string
  description: string
  version: number
  cardCount: number
  sourceName: string
  tags: readonly CuratedTag[]
  myCopies: number
  myLatestVersion: number | null
}

export interface PreviewCard {
  firstText: string
  firstTranscription: string | null
  firstExample: string | null
  secondText: string
  secondTranscription: string | null
  secondExample: string | null
}

export interface DeckPreview {
  id: string
  firstLanguageId: number
  secondLanguageId: number
  firstName: string
  secondName: string
  description: string
  version: number
  sourceName: string
  cardCount: number
  cards: readonly PreviewCard[]
}

interface LibraryRecord {
  id: string
  first_language_id: number
  second_language_id: number
  first_name: string
  second_name: string
  description: string
  version: number
  card_count: number | string
  source_name: string
  tags: CuratedTag[] | null
  my_copies: number | string
  my_latest_version: number | null
}

interface PreviewRecord {
  id: string
  first_language_id: number
  second_language_id: number
  first_name: string
  second_name: string
  description: string
  version: number
  source_name: string
  card_count: number | string
  cards: {
    first_text: string
    first_transcription: string | null
    first_example: string | null
    second_text: string
    second_transcription: string | null
    second_example: string | null
  }[]
}

export async function listLibrary(client: SupabaseClient): Promise<LibraryDeck[]> {
  const { data, error } = await client.rpc('fc_content_list_curated_decks')
  if (error) throw error
  return (data as LibraryRecord[]).map((record) => ({
    id: record.id,
    firstLanguageId: record.first_language_id,
    secondLanguageId: record.second_language_id,
    firstName: record.first_name,
    secondName: record.second_name,
    description: record.description,
    version: record.version,
    cardCount: Number(record.card_count),
    sourceName: record.source_name,
    tags: record.tags ?? [],
    myCopies: Number(record.my_copies),
    myLatestVersion: record.my_latest_version,
  }))
}

export async function getPreview(client: SupabaseClient, id: string): Promise<DeckPreview | null> {
  const { data, error } = await client.rpc('fc_content_get_curated_deck_preview', { p_id: id, p_limit: 30 })
  if (error) throw error
  if (data === null) return null
  const record = data as PreviewRecord
  return {
    id: record.id,
    firstLanguageId: record.first_language_id,
    secondLanguageId: record.second_language_id,
    firstName: record.first_name,
    secondName: record.second_name,
    description: record.description,
    version: record.version,
    sourceName: record.source_name,
    cardCount: Number(record.card_count),
    cards: record.cards.map((card) => ({
      firstText: card.first_text,
      firstTranscription: card.first_transcription,
      firstExample: card.first_example,
      secondText: card.second_text,
      secondTranscription: card.second_transcription,
      secondExample: card.second_example,
    })),
  }
}

export async function cloneDeck(client: SupabaseClient, id: string): Promise<string> {
  const { data, error } = await client.rpc('fc_content_clone_curated_deck', { p_id: id })
  if (error) throw error
  return data as string
}
