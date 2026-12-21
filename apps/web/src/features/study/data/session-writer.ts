import { createLogger } from '@/shared/logging/logger'

import type { NewLearningStep } from '../domain/new-learning-flow'
import type { CountedAnswer } from '../domain/new-learning-session'
import type { NewLearningState } from '../domain/session-state'
import { recordLearnAnswer, recordLearnCardPassed, type LearnDayContext } from './learn-day-stats'
import { forgetCardProgress } from '@/features/srs'
import { recordGamePassed } from './new-learning-progress'
import type { StudySessionRepository } from './study-session-repository'

const log = createLogger('session-writer')

export interface SessionWriterOptions {
  repository: Pick<StudySessionRepository, 'save' | 'complete'>
  sessionId: string
  ownerId: string
  dayStats?: LearnDayContext
  clock?: () => Date
  pendingDelayMs?: number
  canWrite?: () => boolean
  onError: (error: unknown) => void
}

export interface AnswerSave {
  state: NewLearningState
  passed: { cardId: string; step: NewLearningStep } | null
  answer?: CountedAnswer | null
  forgotten?: string | null
  finished: boolean
}

export class SessionWriter {
  private readonly options: SessionWriterOptions
  private queue: Promise<void> = Promise.resolve()
  private pendingTimer: ReturnType<typeof setTimeout> | null = null
  private pendingState: NewLearningState | null = null
  private closed = false

  constructor(options: SessionWriterOptions) {
    this.options = options
  }

  saveAnswer({ state, passed, answer = null, forgotten = null, finished }: AnswerSave): Promise<void> {
    this.cancelPending()
    const { repository, sessionId, ownerId, dayStats } = this.options
    const clock = this.options.clock ?? (() => new Date())
    const counted = dayStats === undefined ? null : answer
    return this.enqueue(async () => {
      if (!this.mayWrite()) return
      const reviewed = passed !== null && passed.step === 'review' && counted === null && dayStats !== undefined ? passed.cardId : null
      if (passed !== null || counted !== null || forgotten !== null) {
        await repository.save(sessionId, state, {
          withProgress: async (transaction) => {
            const now = clock()
            if (forgotten !== null) await forgetCardProgress(transaction, { cardId: forgotten, now })
            if (passed !== null) {
              await recordGamePassed(transaction, { ownerId, cardId: passed.cardId, step: passed.step, enabledSteps: state.steps, now })
            }
            if (reviewed !== null && dayStats !== undefined) {
              await recordLearnCardPassed(transaction, { ownerId, now, context: dayStats, cardId: reviewed })
            }
            if (counted !== null && dayStats !== undefined) {
              await recordLearnAnswer(transaction, { ownerId, now, context: dayStats, answer: counted })
            }
          },
        })
      } else if (!finished) {
        await repository.save(sessionId, state)
      }
      if (finished) {
        this.closed = true
        await repository.complete(sessionId, state)
      }
    })
  }

  savePending(state: NewLearningState): void {
    if (this.closed) return
    this.pendingState = state
    if (this.pendingTimer !== null) clearTimeout(this.pendingTimer)
    this.pendingTimer = setTimeout(() => this.writePending(), this.options.pendingDelayMs ?? 400)
  }

  flush(): Promise<void> {
    if (this.pendingTimer !== null) {
      clearTimeout(this.pendingTimer)
      this.writePending()
    }
    return this.queue
  }

  private reportedLostWrite = false

  private mayWrite(): boolean {
    if (this.options.canWrite === undefined || this.options.canWrite()) return true
    if (!this.reportedLostWrite) {
      this.reportedLostWrite = true
      log.info('a write was dropped: this tab no longer holds the session')
    }
    return false
  }

  private writePending() {
    this.pendingTimer = null
    const state = this.pendingState
    this.pendingState = null
    if (state === null || this.closed) return
    void this.enqueue(async () => {
      if (!this.mayWrite()) return
      await this.options.repository.save(this.options.sessionId, state)
    })
  }

  private cancelPending() {
    if (this.pendingTimer !== null) clearTimeout(this.pendingTimer)
    this.pendingTimer = null
    this.pendingState = null
  }

  private enqueue(task: () => Promise<void>): Promise<void> {
    this.queue = this.queue.then(task).catch((error: unknown) => this.options.onError(error))
    return this.queue
  }
}
