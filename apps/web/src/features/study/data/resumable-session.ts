import { DeckRepository, deckDisplayName } from '@/features/catalogue'
import type { SqlDatabase } from '@/shared/lib/sql-database'

import { sessionLearningPercent } from '../domain/game-progress'
import type { NewLearningStep } from '../domain/new-learning-flow'
import { currentCardOf, currentStepProgress, sameScope, scopeOf, type LearningScope, type SessionLanguagePair } from '../domain/session-state'
import { StudySessionRepository, type ResumableSession } from './study-session-repository'
import { selectOpenNewLearningSessionIds } from './statements'

export interface ResumableSessionInfo {
  sessionId: string
  deckId: string | null
  languagePair: SessionLanguagePair | null
  deckName: string | null
  step: NewLearningStep
  doneCards: number
  totalCards: number
  learningPercent: number
  cardId: string | null
}

export const RESUMABLE_TABLES = ['study_sessions', 'decks'] as const

export async function findOpenSessionOfScope(database: SqlDatabase, scope: LearningScope): Promise<ResumableSession | null> {
  const sessions = new StudySessionRepository(database)
  const ids = await database.getAll<{ id: string }>(selectOpenNewLearningSessionIds.sql)
  for (const { id } of ids) {
    const session = await sessions.getOpen(id)
    if (session !== null && sameScope(scopeOf(session.state), scope)) return session
  }
  return null
}

export async function readOpenSessionDeckIds(database: SqlDatabase): Promise<string[]> {
  const sessions = new StudySessionRepository(database)
  const ids = await database.getAll<{ id: string }>(selectOpenNewLearningSessionIds.sql)
  const deckIds = new Set<string>()
  for (const { id } of ids) {
    const session = await sessions.getOpen(id)
    if (session?.state.deckId != null) deckIds.add(session.state.deckId)
  }
  return [...deckIds]
}

export async function readOpenRootSessionPairs(database: SqlDatabase): Promise<SessionLanguagePair[]> {
  const sessions = new StudySessionRepository(database)
  const ids = await database.getAll<{ id: string }>(selectOpenNewLearningSessionIds.sql)
  const pairs = new Map<string, SessionLanguagePair>()
  for (const { id } of ids) {
    const session = await sessions.getOpen(id)
    if (session === null || session.state.deckId !== null || session.state.languagePair === null) continue
    const pair = session.state.languagePair
    const key = `${pair.firstLanguageId}-${pair.secondLanguageId}`
    if (!pairs.has(key)) pairs.set(key, pair)
  }
  return [...pairs.values()]
}

export async function readResumableSession(database: SqlDatabase, scope: LearningScope | null): Promise<ResumableSessionInfo | null> {
  const decks = new DeckRepository(database)
  const infoOf = async (session: ResumableSession): Promise<ResumableSessionInfo | null> => {
    const { deckId } = session.state
    if (deckId === null) return toInfo(session, null)
    const deck = await decks.getById(deckId)
    return deck === null ? null : toInfo(session, deckDisplayName(deck))
  }
  if (scope !== null) {
    const session = await findOpenSessionOfScope(database, scope)
    return session === null ? null : infoOf(session)
  }
  const ids = await database.getAll<{ id: string }>(selectOpenNewLearningSessionIds.sql)
  const sessions = new StudySessionRepository(database)
  for (const { id } of ids) {
    const session = await sessions.getOpen(id)
    const info = session === null ? null : await infoOf(session)
    if (info !== null) return info
  }
  return null
}

function toInfo(session: ResumableSession, deckName: string | null): ResumableSessionInfo {
  const progress = currentStepProgress(session.state)
  const { deckId, languagePair, currentStep } = session.state
  return { sessionId: session.id, deckId, languagePair, deckName, step: currentStep, doneCards: progress.done, totalCards: progress.total, learningPercent: sessionLearningPercent(session.state), cardId: currentCardOf(session.state) ?? null }
}

export async function discardSessionsOfDecks(database: SqlDatabase, deckIds: readonly string[]): Promise<number> {
  const wanted = new Set(deckIds)
  const sessions = new StudySessionRepository(database)
  const rows = await database.getAll<{ id: string }>(selectOpenNewLearningSessionIds.sql)
  let discarded = 0
  for (const { id } of rows) {
    const session = await sessions.getOpen(id)
    if (session === null || session.state.deckId === null || !wanted.has(session.state.deckId)) continue
    await sessions.discard(id)
    discarded += 1
  }
  return discarded
}
