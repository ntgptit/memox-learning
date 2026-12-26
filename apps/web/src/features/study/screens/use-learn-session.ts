import { useCallback, useEffect, useRef, useState } from 'react'

import { DeckRepository } from '@/features/catalogue'
import { getDeviceId } from '@/shared/lib/device-id'
import type { SqlDatabase } from '@/shared/lib/sql-database'
import { createLogger } from '@/shared/logging/logger'

import { openLearningSession } from '../data/learning-session'
import { SessionWriter } from '../data/session-writer'
import { StudySessionRepository } from '../data/study-session-repository'
import { fillOutcome, fillStays, type FillResolution } from '../domain/fill-answer'
import { answerGuess, answerMatch, answerQuestion, countReviewPage, forgetFill, moveReview, retryFill, reviewPages, skipFinishedReview, type SessionTransition } from '../domain/new-learning-session'
import type { SessionCard } from '../domain/session-card'
import { isSlip } from '../domain/session-slip'
import type { LearningScope, NewLearningState, SessionLanguagePair } from '../domain/session-state'
import { learnLockName, useLearnLock } from '../hooks/use-learn-lock'
import { useSessionWatch, type SessionChange } from '../hooks/use-session-watch'

const log = createLogger('learn-session')

export const FINISH_HOLD_MS = 600

export type LearnPhase =
  | { kind: 'loading' }
  | { kind: 'elsewhere'; lost: boolean }
  | { kind: 'missing' }
  | { kind: 'nothing'; deckName: string | null }
  | { kind: 'error' }
  | { kind: 'running'; resumed: boolean }
  | { kind: 'complete'; learned: number; minutes: number; clean: boolean }

export interface LearnSession {
  phase: LearnPhase
  deckName: string | null
  state: NewLearningState | null
  cards: ReadonlyMap<string, SessionCard>
  languages: SessionLanguagePair | null
  review: { pages: readonly string[]; page: number } | null
  serial: number
  finishing: boolean
  saveFailed: boolean
  takeOver: () => void
  moveReview: (delta: 1 | -1) => void
  pairMatch: (cardId: string, correct: boolean) => void
  pickGuess: (correct: boolean, hadWrong: boolean) => void
  answerRecall: (remembered: boolean) => void
  resolveFill: (resolution: FillResolution) => void
  forgetFill: () => void
  continueLearning: () => void
  keepResumed: () => void
  restart: () => void
  updateCard: (card: SessionCard) => void
  elsewhere: SessionChange | null
  keepHere: () => void
  reload: () => void
  flush: () => Promise<void>
}

const EMPTY_CARDS: ReadonlyMap<string, SessionCard> = new Map()

export type ResumeChoice = 'continue' | 'restart'

export interface LearnSessionOptions {
  resumeChoice?: ResumeChoice
}

export function useLearnSession(database: SqlDatabase | null, ownerId: string, scope: LearningScope, options: LearnSessionOptions = {}): LearnSession {
  const lock = useLearnLock(learnLockName(ownerId, scope))
  const watch = useSessionWatch()
  const sessionId = useRef<string | null>(null)
  const silentReopen = useRef(false)
  const resumeChoice = useRef<ResumeChoice | null>(options.resumeChoice ?? null)
  const [phase, setPhase] = useState<LearnPhase>({ kind: 'loading' })
  const [deckName, setDeckName] = useState<string | null>(null)
  const [state, setState] = useState<NewLearningState | null>(null)
  const [cards, setCards] = useState<ReadonlyMap<string, SessionCard>>(EMPTY_CARDS)
  const [languages, setLanguages] = useState<SessionLanguagePair | null>(null)
  const [review, setReview] = useState<{ pages: readonly string[]; page: number } | null>(null)
  const [serial, setSerial] = useState(0)
  const [finishing, setFinishing] = useState(false)
  const [saveFailed, setSaveFailed] = useState(false)
  const [openCount, setOpenCount] = useState(0)
  const stateRef = useRef<NewLearningState | null>(null)
  const writerRef = useRef<SessionWriter | null>(null)
  const startedAt = useRef(0)
  const fillHadWrong = useRef(false)
  const clean = useRef(false)
  const runId = useRef(0)
  const finished = useRef(false)

  const show = useCallback((next: NewLearningState, fromStep: NewLearningState['currentStep'] | null) => {
    stateRef.current = next
    setState(next)
    if (next.currentStep === 'review' && fromStep !== 'review') {
      const pages = reviewPages(next)
      setReview({ pages, page: Math.max(0, pages.indexOf(next.queue[next.position] ?? '')) })
    } else if (next.currentStep !== 'review') {
      setReview(null)
    }
  }, [])

  const apply = useCallback(
    (transition: SessionTransition, options: { forgotten?: string | null; newQuestion?: boolean } = {}) => {
      const before = stateRef.current
      if (before === null) return
      const next = transition.state
      if (isSlip(before, transition)) clean.current = false
      show(next, before.currentStep)
      if (options.newQuestion !== false) {
        fillHadWrong.current = false
        if (!transition.finished) setSerial((value) => value + 1)
      }
      const passed = transition.passedCardId === null ? null : { cardId: transition.passedCardId, step: before.currentStep }
      const saved = writerRef.current?.saveAnswer({ state: next, passed, answer: transition.answer, forgotten: options.forgotten ?? null, finished: transition.finished })
      if (!transition.finished) return
      finished.current = true
      setFinishing(true)
      const minutes = Math.max(1, Math.round((Date.now() - startedAt.current) / 60_000))
      const run = runId.current
      void Promise.all([saved, new Promise<void>((resolve) => window.setTimeout(resolve, FINISH_HOLD_MS))]).then(() => {
        if (run !== runId.current) return
        setFinishing(false)
        setPhase({ kind: 'complete', learned: next.learned.length, minutes, clean: clean.current })
      })
    },
    [show],
  )

  const scopeKey = typeof scope === 'string' ? scope : `${scope.firstLanguageId}:${scope.secondLanguageId}`
  const scopeRef = useRef(scope)
  useEffect(() => {
    scopeRef.current = scope
  }, [scope])

  useEffect(() => {
    if (database === null || ownerId === '' || lock.status !== 'held') return
    const request = { cancelled: false }
    const currentScope = scopeRef.current
    void (async () => {
      try {
        const deck = typeof currentScope === 'string' ? await new DeckRepository(database).getById(currentScope) : null
        const opened = await openLearningSession(database, { ownerId, scope: currentScope })
        if (request.cancelled) return
        setDeckName(deck?.firstName ?? null)
        if (opened.kind === 'deckMissing') return setPhase({ kind: 'missing' })
        if (opened.kind === 'nothingToLearn') return setPhase({ kind: 'nothing', deckName: opened.deck?.firstName ?? null })
        const choice = resumeChoice.current
        resumeChoice.current = null
        const repository = new StudySessionRepository(database)
        if (opened.resumed && choice === 'restart') {
          await repository.discard(opened.session.id)
          if (!request.cancelled) setOpenCount((value) => value + 1)
          return
        }
        sessionId.current = opened.session.id
        writerRef.current = new SessionWriter({
          repository: watch.track(repository),
          sessionId: opened.session.id,
          ownerId,
          dayStats: { deviceId: getDeviceId(), ...opened.languages },
          canWrite: lock.mayWrite,
          onError: (error) => {
            log.error('saving the learning session failed', error)
            setSaveFailed(true)
          },
        })
        startedAt.current = Date.now()
        setCards(opened.cards)
        setLanguages(opened.languages)
        finished.current = false
        clean.current = !opened.resumed
        setFinishing(false)
        stateRef.current = opened.session.state
        show(opened.session.state, null)
        setPhase({ kind: 'running', resumed: opened.resumed && !silentReopen.current && choice === null })
        silentReopen.current = false
        watch.start(repository, opened.session.id, { revision: opened.session.revision, state: opened.session.state })
        const skip = skipFinishedReview(opened.session.state)
        if (skip !== null) apply(skip)
      } catch (error) {
        log.error('opening the learning session failed', error)
        if (!request.cancelled) setPhase({ kind: 'error' })
      }
    })()
    return () => {
      request.cancelled = true
      runId.current += 1
      watch.stop()
      void writerRef.current?.flush()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [database, ownerId, scopeKey, lock.status, lock.epoch, lock.mayWrite, openCount, show, apply])

  const current = () => (finished.current ? null : stateRef.current)

  const moveReviewPage = (delta: 1 | -1) => {
    const now = current()
    if (now === null || review === null) return
    const to = review.page + delta
    if (to < 0 || to > review.pages.length) return
    const transition = moveReview(now, review.pages, review.page, to)
    if (!transition.finished && transition.state.currentStep === 'review') setReview({ pages: review.pages, page: to })
    apply(transition)
  }

  const resolveFill = (resolution: FillResolution) => {
    const now = current()
    if (now === null) return
    if (fillStays(resolution)) {
      fillHadWrong.current = true
      apply(retryFill(now, { recorded: resolution === 'revealed' }), { newQuestion: false })
      return
    }
    const hadWrong = fillHadWrong.current || resolution === 'typed_wrong_then_i_was_right'
    apply(answerQuestion(now, fillOutcome(resolution, 'learn'), hadWrong))
  }

  const shownPhase: LearnPhase = lock.status === 'busy' || lock.status === 'lost' ? { kind: 'elsewhere', lost: lock.status === 'lost' } : phase

  return {
    phase: shownPhase,
    deckName,
    state,
    cards,
    languages,
    review,
    serial,
    finishing,
    saveFailed,
    takeOver: () => {
      setPhase({ kind: 'loading' })
      void lock.takeOver()
    },
    moveReview: moveReviewPage,
    pairMatch: (cardId, correct) => {
      const now = current()
      if (now !== null) apply(answerMatch(now, cardId, correct), { newQuestion: false })
    },
    pickGuess: (correct, hadWrong) => {
      const now = current()
      if (now !== null) apply(answerGuess(now, correct ? 'correct' : 'wrong', hadWrong), { newQuestion: correct })
    },
    answerRecall: (remembered) => {
      const now = current()
      if (now !== null) apply(answerQuestion(now, remembered ? 'correct' : 'wrong'))
    },
    resolveFill,
    forgetFill: () => {
      const now = current()
      if (now === null) return
      const transition = forgetFill(now)
      apply(transition, { forgotten: transition.forgotCardId })
    },
    continueLearning: () => {
      setPhase({ kind: 'loading' })
      setOpenCount((value) => value + 1)
    },
    keepResumed: () => setPhase({ kind: 'running', resumed: false }),
    restart: () => {
      runId.current += 1
      const id = sessionId.current
      if (database === null || id === null) return
      setPhase({ kind: 'loading' })
      writerRef.current = null
      new StudySessionRepository(database).discard(id).then(
        () => setOpenCount((value) => value + 1),
        (error: unknown) => {
          log.error('dropping the unfinished session failed', error)
          setPhase({ kind: 'error' })
        },
      )
    },
    updateCard: (card) => {
      setCards((currentCards) => new Map(currentCards).set(card.cardId, card))
      const now = current()
      if (now !== null && now.currentStep === 'review' && review !== null) apply(countReviewPage(now, review.pages, review.page), { newQuestion: false })
    },
    elsewhere: watch.change,
    keepHere: watch.keepHere,
    reload: () => {
      runId.current += 1
      silentReopen.current = true
      watch.keepHere()
      setPhase({ kind: 'loading' })
      setOpenCount((value) => value + 1)
    },
    flush: () => writerRef.current?.flush() ?? Promise.resolve(),
  }
}
