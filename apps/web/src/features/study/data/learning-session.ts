import { DeckRepository, type Deck } from '@/features/catalogue'
import { selectLanguages, type LanguageRow } from '@/features/languages'
import { StudySettingsRepository } from './study-settings-repository'
import type { SqlDatabase } from '@/shared/lib/sql-database'
import type { FlashcardFace } from '@/shared/lib/card-typography'

import type { SessionCard } from '../domain/session-card'
import { selectLearningWindow, type LearningCandidate } from '../domain/learning-window'
import { isNewLearningStep, type NewLearningStep } from '../domain/new-learning-flow'
import type { LearningScope, SessionLanguagePair } from '../domain/session-state'
import { selectDeckTreeStudyCards, selectDecksOfCards, selectSessionSidesOfCards, selectStudyGames, type DeckTreeStudyCardRow } from './statements'
import { findOpenSessionOfScope } from './resumable-session'
import { StudySessionRepository, type ResumableSession } from './study-session-repository'
import { jsonIds } from '@/infrastructure/powersync/sql-statement'

export type OpenedLearningSession =
  | { kind: 'ready'; languages: SessionLanguagePair; session: ResumableSession; cards: Map<string, SessionCard>; resumed: boolean }
  | { kind: 'nothingToLearn'; deck: Deck | null }
  | { kind: 'deckMissing' }

export interface OpenLearningOptions {
  ownerId: string
  scope: LearningScope
  random?: () => number
}

export async function openLearningSession(database: SqlDatabase, options: OpenLearningOptions): Promise<OpenedLearningSession> {
  const { scope } = options
  const decks = new DeckRepository(database)
  let deck: Deck | null = null
  let languages: SessionLanguagePair
  if (typeof scope === 'string') {
    deck = await decks.getById(scope)
    if (deck === null) return { kind: 'deckMissing' }
    languages = { firstLanguageId: deck.firstLanguageId, secondLanguageId: deck.secondLanguageId }
  } else {
    languages = scope
  }

  const sessions = new StudySessionRepository(database)
  const open = await findOpenSessionOfScope(database, scope)
  if (open !== null) {
    const cards = await loadSessionCards(database, open.state.queue)
    if (cards.size === open.state.queue.length) return { kind: 'ready', languages, session: open, cards, resumed: true }
    await sessions.discard(open.id)
  }

  const settings = await new StudySettingsRepository(database).load(options.ownerId)
  const playedIds = typeof scope === 'string' ? [scope] : await decks.visibleRootIdsOfPair(scope)
  const rows = await database.getAll<DeckTreeStudyCardRow>(selectDeckTreeStudyCards.sql, [jsonIds(playedIds)])
  const gameCodes = await gameCodesById(database)
  const candidates = learningCandidates(rows, gameCodes, settings.enabledSteps)
  if (candidates.length === 0) return { kind: 'nothingToLearn', deck }

  const queue = selectLearningWindow(candidates, { size: settings.windowSize, shuffle: settings.shuffleCards, ...(options.random === undefined ? {} : { random: options.random }) })
  const session = await sessions.start(options.ownerId, scope, queue, settings.enabledSteps)
  return { kind: 'ready', languages, session, cards: await loadSessionCards(database, queue), resumed: false }
}

export function learningCandidates(
  rows: readonly DeckTreeStudyCardRow[],
  gameCodes: ReadonlyMap<number, string>,
  enabledSteps: readonly NewLearningStep[],
): LearningCandidate[] {
  const enabled = new Set<string>(enabledSteps)
  return rows
    .filter((row) => Number(row.in_hidden_sub_deck) !== 1)
    .filter((row) => Number(row.is_excluded ?? 0) !== 1)
    .filter((row) => Number(row.has_progress) === 0 || row.box_position === 0)
    .map((row) => {
      const ids = JSON.parse(row.completed_game_ids) as number[]
      const passedGames = ids.filter((id) => enabled.has(gameCodes.get(Number(id)) ?? '')).length
      return { cardId: row.card_id, passedGames }
    })
}

async function gameCodesById(database: SqlDatabase): Promise<Map<number, string>> {
  const rows = await database.getAll<{ id: number | string; code: string }>(selectStudyGames.sql)
  return new Map(rows.filter((row) => isNewLearningStep(row.code)).map((row) => [Number(row.id), row.code]))
}

const ID_SLICE = 400

function slices<T>(items: readonly T[], size: number): T[][] {
  const result: T[][] = []
  for (let start = 0; start < items.length; start += size) result.push(items.slice(start, start + size))
  return result
}

interface SideRow {
  card_id: string
  side: 'first' | 'second'
  text: string
  transcription: string | null
  example: string | null
}

export async function loadSessionCards(database: SqlDatabase, queue: readonly string[]): Promise<Map<string, SessionCard>> {
  const result = new Map<string, SessionCard>()
  if (queue.length === 0) return result
  const decksRepository = new DeckRepository(database)
  const languages = await database.getAll<LanguageRow>(selectLanguages.sql)
  const deckOfCard = new Map<string, string>()
  const sidesOfCard = new Map<string, { first?: SideRow; second?: SideRow }>()
  for (const ids of slices(queue, ID_SLICE)) {
    const slice = jsonIds(ids)
    const cards = await database.getAll<{ id: string; deck_id: string }>(selectDecksOfCards.sql, [slice])
    for (const card of cards) deckOfCard.set(card.id, card.deck_id)
    const sides = await database.getAll<SideRow>(selectSessionSidesOfCards.sql, [slice])
    for (const side of sides) {
      const entry = sidesOfCard.get(side.card_id) ?? {}
      entry[side.side] = side
      sidesOfCard.set(side.card_id, entry)
    }
  }
  const faces = new Map<string, { first: FaceLanguage; second: FaceLanguage } | null>()
  for (const deckId of new Set(deckOfCard.values())) {
    const deck = await decksRepository.getById(deckId)
    faces.set(deckId, deck === null ? null : { first: face(languages, deck.firstLanguageId), second: face(languages, deck.secondLanguageId) })
  }
  for (const cardId of queue) {
    const deckId = deckOfCard.get(cardId)
    const pair = deckId === undefined ? null : faces.get(deckId)
    const sides = sidesOfCard.get(cardId)
    if (pair === null || pair === undefined) continue
    result.set(cardId, { cardId, front: faceOf(sides?.first, pair.first), back: faceOf(sides?.second, pair.second) })
  }
  return result
}

type FaceLanguage = Omit<FlashcardFace, 'text' | 'transcription' | 'example'>

function face(languages: readonly LanguageRow[], languageId: number): FaceLanguage {
  const language = languages.find((row) => Number(row.id) === languageId)
  const code = language?.code ?? 'und'
  return { lang: code, dir: language?.text_direction === 'rtl' ? 'rtl' : 'ltr', languageLabel: code.toUpperCase() }
}

function faceOf(value: SideRow | undefined, language: FaceLanguage): FlashcardFace {
  return {
    ...language,
    text: value?.text ?? '',
    ...(value?.transcription == null ? {} : { transcription: value.transcription }),
    ...(value?.example == null ? {} : { example: value.example }),
  }
}
