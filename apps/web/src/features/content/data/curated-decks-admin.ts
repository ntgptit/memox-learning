import type { SupabaseClient } from '@supabase/supabase-js'

import type { ImportCard } from '../domain/curated-import'
import type { DeckStatus, DeckDraft, CardDraft } from '../domain/curated-deck'
import type { TreeNodeData } from '../domain/curated-tree'
import type { PlannedDeck } from '../domain/curated-tree-import'

export interface CuratedDeckSummary {
  id: string
  firstLanguageId: number
  secondLanguageId: number
  firstName: string
  secondName: string
  status: DeckStatus
  version: number
  sourceId: string
  cardCount: number
  tagIds: readonly string[]
  updatedAt: string
  parentId: string | null
}

export interface CuratedCard {
  id: string
  position: number
  firstText: string
  firstTranscription: string | null
  firstExample: string | null
  firstNote: string | null
  secondText: string
  secondTranscription: string | null
  secondExample: string | null
  secondNote: string | null
}

export interface CuratedDeckDetail {
  id: string
  firstLanguageId: number
  secondLanguageId: number
  firstName: string
  secondName: string
  description: string
  sourceId: string
  status: DeckStatus
  version: number
  updatedAt: string
  cards: readonly CuratedCard[]
  tagIds: readonly string[]
  parentId: string | null
  rootId: string
  tree: readonly TreeNodeData[]
}

export interface LanguageOption {
  id: number
  name: string
}

interface SummaryRecord {
  id: string
  first_language_id: number
  second_language_id: number
  first_name: string
  second_name: string
  status: DeckStatus
  version: number
  source_id: string
  card_count: number | string
  tag_ids: string[] | null
  updated_at: string
  parent_id: string | null
}

interface CardRecord {
  id: string
  position: number
  first_text: string
  first_transcription: string | null
  first_example: string | null
  first_note: string | null
  second_text: string
  second_transcription: string | null
  second_example: string | null
  second_note: string | null
}

interface DetailRecord {
  deck: {
    id: string
    first_language_id: number
    second_language_id: number
    first_name: string
    second_name: string
    description: string
    source_id: string
    status: DeckStatus
    version: number
    updated_at: string
    parent_id: string | null
  }
  cards: CardRecord[]
  tag_ids: string[]
  root_id: string
  tree: { id: string; parent_id: string | null; first_name: string; second_name: string; card_count: number | string }[]
}

export async function listCuratedDecks(client: SupabaseClient): Promise<CuratedDeckSummary[]> {
  const { data, error } = await client.rpc('fc_content_list_curated_decks_editor', { p_status: null })
  if (error) throw error
  return (data as SummaryRecord[]).map((record) => ({
    id: record.id,
    firstLanguageId: record.first_language_id,
    secondLanguageId: record.second_language_id,
    firstName: record.first_name,
    secondName: record.second_name,
    status: record.status,
    version: record.version,
    sourceId: record.source_id,
    cardCount: Number(record.card_count),
    tagIds: record.tag_ids ?? [],
    updatedAt: record.updated_at,
    parentId: record.parent_id ?? null,
  }))
}

export async function getCuratedDeck(client: SupabaseClient, id: string): Promise<CuratedDeckDetail | null> {
  const { data, error } = await client.rpc('fc_content_get_curated_deck', { p_id: id })
  if (error) throw error
  if (data === null) return null
  const record = data as DetailRecord
  return {
    id: record.deck.id,
    firstLanguageId: record.deck.first_language_id,
    secondLanguageId: record.deck.second_language_id,
    firstName: record.deck.first_name,
    secondName: record.deck.second_name,
    description: record.deck.description,
    sourceId: record.deck.source_id,
    status: record.deck.status,
    version: record.deck.version,
    updatedAt: record.deck.updated_at,
    tagIds: record.tag_ids,
    parentId: record.deck.parent_id ?? null,
    rootId: record.root_id ?? record.deck.id,
    tree: (record.tree ?? [{ id: record.deck.id, parent_id: null, first_name: record.deck.first_name, second_name: record.deck.second_name, card_count: record.cards.length }]).map((node) => ({ id: node.id, parentId: node.parent_id, firstName: node.first_name, secondName: node.second_name, cardCount: Number(node.card_count) })),
    cards: record.cards.map((card) => ({
      id: card.id,
      position: card.position,
      firstText: card.first_text,
      firstTranscription: card.first_transcription,
      firstExample: card.first_example,
      firstNote: card.first_note,
      secondText: card.second_text,
      secondTranscription: card.second_transcription,
      secondExample: card.second_example,
      secondNote: card.second_note,
    })),
  }
}

export async function saveCuratedDeck(client: SupabaseClient, draft: DeckDraft): Promise<string> {
  const { data, error } = await client.rpc('fc_content_save_curated_deck', {
    p_id: draft.id,
    p_first_language_id: draft.firstLanguageId,
    p_second_language_id: draft.secondLanguageId,
    p_first_name: draft.firstName,
    p_second_name: draft.secondName,
    p_description: draft.description,
    p_source_id: draft.sourceId,
    p_tag_ids: draft.tagIds,
    p_parent_id: draft.id === null ? draft.parentId : null,
  })
  if (error) throw error
  return data as string
}

export async function moveCuratedDeck(client: SupabaseClient, id: string, parentId: string | null): Promise<void> {
  const { error } = await client.rpc('fc_content_move_curated_deck', { p_id: id, p_parent_id: parentId })
  if (error) throw error
}

export async function saveCuratedCard(client: SupabaseClient, deckId: string, card: CardDraft): Promise<void> {
  const { error } = await client.rpc('fc_content_save_curated_card', {
    p_deck: deckId,
    p_card_id: card.id,
    p_fields: {
      first_text: card.firstText,
      first_transcription: card.firstTranscription,
      first_example: card.firstExample,
      first_note: card.firstNote,
      second_text: card.secondText,
      second_transcription: card.secondTranscription,
      second_example: card.secondExample,
      second_note: card.secondNote,
    },
  })
  if (error) throw error
}

export async function deleteCuratedCard(client: SupabaseClient, deckId: string, cardId: string): Promise<void> {
  const { error } = await client.rpc('fc_content_delete_curated_card', { p_deck: deckId, p_card_id: cardId })
  if (error) throw error
}

export async function setCuratedDeckStatus(client: SupabaseClient, id: string, status: DeckStatus): Promise<void> {
  const { error } = await client.rpc('fc_content_set_curated_deck_status', { p_id: id, p_status: status })
  if (error) throw error
}

export async function deleteCuratedDeck(client: SupabaseClient, id: string): Promise<void> {
  const { error } = await client.rpc('fc_content_delete_curated_deck', { p_id: id })
  if (error) throw error
}

export async function listLanguages(client: SupabaseClient): Promise<LanguageOption[]> {
  const { data, error } = await client.from('languages').select('id, name').eq('kind', 'language').order('name')
  if (error) throw error
  return (data as { id: number; name: string }[]).map((row) => ({ id: row.id, name: row.name }))
}

export async function importCuratedCards(client: SupabaseClient, deckId: string, cards: readonly ImportCard[]): Promise<number> {
  const { data, error } = await client.rpc('fc_content_import_curated_cards', {
    p_deck: deckId,
    p_cards: cards.map((card) => ({
      first_text: card.firstText,
      first_transcription: card.firstTranscription,
      first_example: card.firstExample,
      first_note: card.firstNote,
      second_text: card.secondText,
      second_transcription: card.secondTranscription,
      second_example: card.secondExample,
      second_note: card.secondNote,
    })),
  })
  if (error) throw error
  return Number(data)
}

export async function importCuratedTree(
  client: SupabaseClient,
  decks: readonly PlannedDeck[],
  base: { firstLanguageId: number; secondLanguageId: number; sourceId: string },
): Promise<string> {
  const ids: string[] = []
  try {
    for (const deck of decks) {
      const parentId = deck.parent === null ? null : (ids[deck.parent] ?? null)
      const id = await saveCuratedDeck(client, { id: null, ...base, firstName: deck.firstName, secondName: deck.secondName, description: '', tagIds: [], parentId })
      ids.push(id)
      if (deck.cards.length > 0) await importCuratedCards(client, id, deck.cards)
    }
  } catch (error) {
    if (ids[0] !== undefined) await deleteCuratedDeck(client, ids[0]).catch(() => undefined)
    throw error
  }
  const root = ids[0]
  if (root === undefined) throw new Error('nothing to import')
  return root
}
