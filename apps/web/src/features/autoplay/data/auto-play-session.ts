import { DeckRepository, type Deck } from '@/features/catalogue'
import { readPreferences } from '@/features/preferences'
import { StudySettingsRepository, type SessionCard, loadSessionCards, selectDeckTreeStudyCards } from '@/features/study'
import { execute, jsonIds, queryAll } from '@/infrastructure/powersync/sql-statement'
import { newId } from '@/shared/lib/ids'
import { shuffled } from '@/shared/lib/shuffle'
import type { SqlDatabase } from '@/shared/lib/sql-database'

import { deleteAutoPlayMarks, insertAutoPlayMark, selectAutoPlayMarks } from './statements'

export type OpenedAutoPlay =
  | { kind: 'deckMissing' }
  | { kind: 'empty'; deck: Deck }
  | {
      kind: 'ready'
      deck: Deck
      cards: SessionCard[]
      remainingIds: string[]
      pauseMs: number
      pauseBetweenCardsMs: number
      repeat: boolean
      startIndex: number
      allPlayed: boolean
      markPlayed: (cardId: string) => Promise<void>
      clearPlayed: () => Promise<void>
    }

export const FIRST_BATCH_SIZE = 100
export const LATER_BATCH_SIZE = 400

export async function openAutoPlay(
  database: SqlDatabase,
  options: { ownerId: string; deckId: string; random?: () => number },
): Promise<OpenedAutoPlay> {
  const deck = await new DeckRepository(database).getById(options.deckId)
  if (deck === null) return { kind: 'deckMissing' }
  const rows = await database.getAll(selectDeckTreeStudyCards.sql, [jsonIds([options.deckId])])
  const ids = (rows as { card_id: string; in_hidden_sub_deck: number; is_excluded: number | null }[])
    .filter((row) => Number(row.in_hidden_sub_deck) !== 1 && Number(row.is_excluded ?? 0) !== 1)
    .map((row) => row.card_id)
  const settings = await new StudySettingsRepository(database).load(options.ownerId)
  const base = settings.shuffleCards ? shuffled(ids, options.random) : ids
  const played = new Set((await queryAll(database, selectAutoPlayMarks, [jsonIds(base)])).map((row) => row.card_id))
  const order = [...base.filter((id) => played.has(id)), ...base.filter((id) => !played.has(id))]
  const startIndex = played.size
  const allPlayed = base.length > 0 && played.size >= base.length
  const cards = await loadInOrder(database, order.slice(0, FIRST_BATCH_SIZE))
  if (cards.length === 0 && order.length <= FIRST_BATCH_SIZE) return { kind: 'empty', deck }
  const preferences = await readPreferences(database)
  return {
    kind: 'ready',
    deck,
    cards,
    remainingIds: order.slice(FIRST_BATCH_SIZE),
    pauseMs: preferences['game.autoplay.pause_ms'],
    pauseBetweenCardsMs: preferences['game.autoplay.pause_between_cards_ms'],
    repeat: preferences['game.autoplay.repeat'],
    startIndex,
    allPlayed,
    markPlayed: async (cardId) => {
      await execute(database, insertAutoPlayMark, [newId(), options.ownerId, cardId, new Date().toISOString()])
    },
    clearPlayed: async () => {
      await execute(database, deleteAutoPlayMarks, [jsonIds(order)])
    },
  }
}

async function loadInOrder(database: SqlDatabase, ids: readonly string[]): Promise<SessionCard[]> {
  const loaded = await loadSessionCards(database, ids)
  return ids.flatMap((id) => {
    const card = loaded.get(id)
    return card === undefined ? [] : [card]
  })
}

export async function loadRemainingCards(
  database: SqlDatabase,
  ids: readonly string[],
  onBatch: (cards: SessionCard[]) => void,
  signal: AbortSignal,
): Promise<void> {
  for (let start = 0; start < ids.length; start += LATER_BATCH_SIZE) {
    if (signal.aborted) return
    const batch = await loadInOrder(database, ids.slice(start, start + LATER_BATCH_SIZE))
    if (signal.aborted) return
    onBatch(batch)
    await new Promise<void>((resolve) => setTimeout(resolve, 0))
  }
}
