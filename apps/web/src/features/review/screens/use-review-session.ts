import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { readPreferences, savePreference } from '@/features/preferences'
import { EMPTY_MATCH_BLOCK, pairInBlock, SRS_LEARNED_POSITION, SrsSettingsRepository, type WrongAnswerAction, type MatchBlockState, type SrsBoxPosition, type ReviewGameKind, type ReviewMode, type SingleGameSelection } from '@/features/srs'
import { fillStays, type FillResolution, type LearningScope, type SessionCard, type SessionLanguagePair } from '@/features/study'
import { getDeviceId } from '@/shared/lib/device-id'
import type { SqlDatabase } from '@/shared/lib/sql-database'
import { createLogger } from '@/shared/logging/logger'

import { forgetReviewCard, openReviewSession, readLearnedBoxWrongAction, recordReviewAnswer, recordReviewRetry, startReviewRound as startNewRound } from '../data/review-session'
import { answerInRound, forgetInRound, startReviewRound, type ForgetGame, type ReviewAttempt, type ReviewRoundState } from '../domain/review-round'

const log = createLogger('review-session')

export const REVIEW_MATCH_BLOCK = 5

const EMPTY_CARDS: ReadonlyMap<string, SessionCard> = new Map()

export type ReviewPhase =
  | { kind: 'loading' }
  | { kind: 'missing' }
  | { kind: 'nothing' }
  | { kind: 'error' }
  | { kind: 'pick' }
  | { kind: 'running' }
  | { kind: 'complete'; minutes: number }

export interface AskedQuestion {
  cardId: string
  serial: number
}

export interface ReviewMatch {
  blockIndex: number
  block: MatchBlockState
  scored: Readonly<Record<string, 'correct' | 'wrong'>>
}

export interface ReviewSession {
  phase: ReviewPhase
  deckName: string | null
  queue: readonly string[]
  cards: ReadonlyMap<string, SessionCard>
  languages: SessionLanguagePair | null
  game: ReviewGameKind | null
  lastGame: ReviewGameKind | null
  round: ReviewRoundState | null
  match: ReviewMatch | null
  learned: number
  serial: number
  forgotCard: boolean
  saveFailed: boolean
  newRoundFailed: boolean
  pick: (game: ReviewGameKind) => void
  pickGuess: (correct: boolean, hadWrong: boolean) => void
  answerRecall: (remembered: boolean) => void
  resolveFill: (resolution: FillResolution) => void
  pairMatch: (cardId: string, correct: boolean) => void
  newRound: () => void
  forget: (game: ForgetGame, asked: AskedQuestion) => void
  boxPositions: ReadonlyMap<string, SrsBoxPosition>
  startPositions: ReadonlyMap<string, SrsBoxPosition>
  boxPercents: ReadonlyMap<number, number>
  checkHint: { action: string | null } | null
  wrongAnswerAction: WrongAnswerAction | null
  startCheck: (never: boolean) => void
  updateCard: (card: SessionCard) => void
}

interface Opened {
  deckName: string | null
  queue: string[]
  cards: ReadonlyMap<string, SessionCard>
  languages: SessionLanguagePair
  selection: SingleGameSelection
}

export function useReviewSession(database: SqlDatabase | null, ownerId: string, scope: LearningScope, mode: ReviewMode, routeGame: ReviewGameKind | null): ReviewSession {
  const [phase, setPhase] = useState<ReviewPhase>({ kind: 'loading' })
  const [opened, setOpened] = useState<Opened | null>(null)
  const [game, setGame] = useState<ReviewGameKind | null>(null)
  const [lastGame, setLastGame] = useState<ReviewGameKind | null>(null)
  const [round, setRound] = useState<ReviewRoundState | null>(null)
  const [match, setMatch] = useState<ReviewMatch | null>(null)
  const [learned, setLearned] = useState(0)
  const [serial, setSerial] = useState(0)
  const [forgotCard, setForgotCard] = useState(false)
  const [saveFailed, setSaveFailed] = useState(false)
  const [newRoundFailed, setNewRoundFailed] = useState(false)
  const [openCount, setOpenCount] = useState(0)
  const [boxPositions, setBoxPositions] = useState<ReadonlyMap<string, SrsBoxPosition>>(new Map())
  const [startPositions, setStartPositions] = useState<ReadonlyMap<string, SrsBoxPosition>>(new Map())
  const [boxPercents, setBoxPercents] = useState<ReadonlyMap<number, number>>(new Map())
  const [wrongAnswerAction, setWrongAnswerAction] = useState<WrongAnswerAction | null>(null)
  const [checkHint, setCheckHint] = useState<{ action: string | null } | null>(null)
  const [cardsOverride, setCardsOverride] = useState<ReadonlyMap<string, SessionCard>>(new Map())
  const roundRef = useRef<ReviewRoundState | null>(null)
  const writes = useRef<Promise<void>>(Promise.resolve())
  const startedAt = useRef(0)
  const mounted = useRef(true)
  const runId = useRef(0)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  const scopeRef = useRef(scope)
  useEffect(() => {
    scopeRef.current = scope
  }, [scope])
  const scopeKey = typeof scope === 'string' ? scope : `${scope.firstLanguageId}:${scope.secondLanguageId}`

  const begin = useCallback((chosen: ReviewGameKind, queue: readonly string[]) => {
    runId.current += 1
    setGame(chosen)
    setForgotCard(false)
    startedAt.current = Date.now()
    if (chosen === 'match') {
      roundRef.current = null
      setRound(null)
      setMatch({ blockIndex: 0, block: EMPTY_MATCH_BLOCK, scored: {} })
    } else {
      const started = startReviewRound(queue)
      roundRef.current = started
      setRound(started)
      setMatch(null)
    }
    setPhase({ kind: 'running' })
  }, [])

  useEffect(() => {
    if (database === null || ownerId === '') return
    const request = { cancelled: false }
    void (async () => {
      try {
        const result = await openReviewSession(database, { ownerId, scope: scopeRef.current, now: new Date(), mode })
        const preferences = await readPreferences(database)
        if (request.cancelled) return
        if (result.kind === 'deckMissing') return setPhase({ kind: 'missing' })
        const deckName = result.deck?.firstName ?? null
        if (result.kind === 'nothingDue') {
          setOpened({ deckName, queue: [], cards: new Map(), languages: { firstLanguageId: 0, secondLanguageId: 0 }, selection: 'leitner' })
          return setPhase({ kind: 'nothing' })
        }
        setOpened({ deckName, queue: result.queue, cards: result.cards, languages: result.languages, selection: result.selection })
        setBoxPositions(result.boxPositions)
        setStartPositions(result.boxPositions)
        setBoxPercents(result.boxPercents)
        setWrongAnswerAction((await new SrsSettingsRepository(database).load())?.wrongAnswerAction ?? null)
        setLastGame(preferences['review.last_game'])
        setLearned(0)
        if (mode === 'check' && !preferences['game.check_hint_seen']) setCheckHint({ action: await readLearnedBoxWrongAction(database) })
        if (routeGame === null) setPhase({ kind: 'pick' })
        else begin(routeGame, result.queue)
      } catch (error) {
        log.error('opening the review session failed', error)
        if (!request.cancelled) setPhase({ kind: 'error' })
      }
    })()
    return () => {
      request.cancelled = true
    }
  }, [database, ownerId, scopeKey, mode, routeGame, openCount, begin])

  const write = (task: () => Promise<void>) => {
    writes.current = writes.current.then(task).catch((error: unknown) => {
      log.error('saving a review answer failed', error)
      setSaveFailed(true)
    })
  }

  const finish = () => {
    const minutes = Math.max(1, Math.round((Date.now() - startedAt.current) / 60_000))
    const mine = runId.current
    void writes.current.then(() => {
      if (mounted.current && runId.current === mine) setPhase({ kind: 'complete', minutes })
    })
  }

  const answerBase = () => ({ ownerId, deviceId: getDeviceId(), mode, ...(opened === null ? {} : { selection: opened.selection }) })

  const attempt = (attemptOf: Omit<ReviewAttempt, 'cardId'>, chosen: ReviewGameKind, newQuestion: boolean) => {
    const state = roundRef.current
    if (database === null || state === null || state.current === null) return
    const cardId = state.current
    const result = answerInRound(state, { ...attemptOf, cardId })
    roundRef.current = result.state
    setRound(result.state)
    if (newQuestion) setSerial((value) => value + 1)
    const base = { ...answerBase(), cardId, now: new Date(), game: chosen }
    if (result.record === 'full') {
      write(async () => {
        const effect = await recordReviewAnswer(database, { ...base, outcome: attemptOf.outcome, ...(attemptOf.countDay === false ? { countDay: false } : {}) })
        setBoxPositions((current) => new Map(current).set(cardId, effect.boxPosition))
        if (effect.boxPosition === SRS_LEARNED_POSITION) setLearned((value) => value + 1)
      })
    } else if (result.record === 'day_only') {
      write(() => recordReviewRetry(database, { ...base, correct: attemptOf.outcome === 'correct' }))
    }
    if (result.finished) finish()
  }

  const pairMatch = (cardId: string, correct: boolean) => {
    if (database === null || opened === null || match === null) return
    const blockIds = opened.queue.slice(match.blockIndex * REVIEW_MATCH_BLOCK, (match.blockIndex + 1) * REVIEW_MATCH_BLOCK)
    const step = pairInBlock(match.block, blockIds, cardId, correct)
    const scored = step.scored === null ? match.scored : { ...match.scored, [step.scored.cardId]: step.scored.outcome }
    const lastBlock = (match.blockIndex + 1) * REVIEW_MATCH_BLOCK >= opened.queue.length
    if (step.blockDone && lastBlock) setMatch({ ...match, block: step.state, scored })
    else if (step.blockDone) setMatch({ blockIndex: match.blockIndex + 1, block: EMPTY_MATCH_BLOCK, scored })
    else setMatch({ ...match, block: step.state, scored })
    write(async () => {
      const effect = await recordReviewAnswer(database, { ...answerBase(), cardId: step.attempt.cardId, now: new Date(), game: 'match', outcome: step.attempt.outcome, matchAttempt: true })
      setBoxPositions((current) => new Map(current).set(step.attempt.cardId, effect.boxPosition))
      if (effect.boxPosition === SRS_LEARNED_POSITION && step.attempt.outcome === 'correct') setLearned((value) => value + 1)
    })
    if (step.blockDone && lastBlock) finish()
  }

  const openedCards = opened?.cards
  const cards = useMemo(() => (cardsOverride.size === 0 ? (openedCards ?? EMPTY_CARDS) : new Map([...(openedCards ?? EMPTY_CARDS), ...cardsOverride])), [openedCards, cardsOverride])

  const forget = (game: ForgetGame, { cardId, serial: askedSerial }: AskedQuestion) => {
    const state = roundRef.current
    if (database === null || state === null) return
    setForgotCard(true)
    const stillAsked = askedSerial === serial && state.current === cardId
    const result = stillAsked ? forgetInRound(state, cardId, game) : null
    if (result !== null) {
      roundRef.current = result.state
      setRound(result.state)
      setSerial((value) => value + 1)
    }
    write(async () => {
      const effect = await forgetReviewCard(database, { ...answerBase(), cardId, now: new Date() })
      setBoxPositions((current) => new Map(current).set(cardId, effect.boxPosition))
    })
    if (result?.finished) finish()
  }

  return {
    phase,
    deckName: opened?.deckName ?? null,
    queue: opened?.queue ?? [],
    cards,
    languages: opened?.languages ?? null,
    game,
    lastGame,
    round,
    match,
    learned,
    serial,
    forgotCard,
    saveFailed,
    newRoundFailed,
    pick: (chosen) => {
      if (opened === null) return
      if (database !== null) savePreference(database, ownerId, 'review.last_game', chosen).catch((error: unknown) => log.warn('saving the last game failed', error))
      begin(chosen, opened.queue)
    },
    pickGuess: (correct) => attempt({ outcome: correct ? 'correct' : 'wrong', stay: !correct }, 'guess', correct),
    answerRecall: (remembered) => attempt({ outcome: remembered ? 'correct' : 'wrong', stay: false }, 'recall', true),
    resolveFill: (resolution) => {
      const stays = fillStays(resolution)
      const outcome = resolution === 'typed_correct' || resolution === 'typed_wrong_then_i_was_right' ? 'correct' : 'wrong'
      attempt({ outcome, stay: stays, ...(resolution === 'revealed' ? { countDay: false } : {}) }, 'fill', !stays)
    },
    forget,
    pairMatch,
    boxPositions,
    startPositions,
    boxPercents,
    checkHint,
    wrongAnswerAction,
    startCheck: (never) => {
      setCheckHint(null)
      if (never && database !== null) savePreference(database, ownerId, 'game.check_hint_seen', true).catch((error: unknown) => log.warn('saving the Check hint flag failed', error))
    },
    updateCard: (card) => setCardsOverride((current) => new Map(current).set(card.cardId, card)),
    newRound: () => {
      if (database === null) return
      runId.current += 1
      setNewRoundFailed(false)
      startNewRound(database, scopeRef.current, mode).then(
        () => {
          setPhase({ kind: 'loading' })
          setOpenCount((value) => value + 1)
        },
        (error: unknown) => {
          log.error('starting a new round failed', error)
          setNewRoundFailed(true)
        },
      )
    },
  }
}
