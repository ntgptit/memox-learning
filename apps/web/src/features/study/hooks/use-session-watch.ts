import { useCallback, useEffect, useRef, useState } from 'react'

import { createLogger } from '@/shared/logging/logger'

import { classifySessionChange, type OwnSessionStamp } from '../domain/session-origin'
import type { NewLearningState } from '../domain/session-state'
import type { SessionStamp, StudySessionRepository } from '../data/study-session-repository'

const log = createLogger('session-watch')

export type SessionChange = 'foreign' | 'finished'

type SaveRepository = Pick<StudySessionRepository, 'save' | 'complete'>

export interface SessionWatch {
  track: <R extends SaveRepository>(repository: R) => R
  start: (repository: Pick<StudySessionRepository, 'watchStamp'>, sessionId: string, own: OwnSessionStamp) => void
  stop: () => void
  change: SessionChange | null
  keepHere: () => void
}

export function useSessionWatch(): SessionWatch {
  const [change, setChange] = useState<SessionChange | null>(null)
  const own = useRef<OwnSessionStamp | null>(null)
  const latest = useRef<SessionStamp | null | undefined>(undefined)
  const inFlight = useRef(0)
  const completedHere = useRef(false)
  const abort = useRef<AbortController | null>(null)
  const raised = useRef(false)

  const evaluate = useCallback(() => {
    if (inFlight.current > 0 || own.current === null || latest.current === undefined || raised.current || completedHere.current) return
    const verdict = classifySessionChange(own.current, latest.current)
    if (verdict === 'own') return
    raised.current = true
    log.info(verdict === 'foreign' ? 'the session was continued on another device' : 'the session ended on another device')
    setChange(verdict)
  }, [])

  const track = useCallback(
    <R extends SaveRepository>(repository: R): R => {
      const wrapped = Object.create(repository) as R
      wrapped.save = async (sessionId, state: NewLearningState, options) => {
        inFlight.current += 1
        try {
          const revision = await repository.save(sessionId, state, options)
          own.current = { revision, state }
          return revision
        } finally {
          inFlight.current -= 1
          evaluate()
        }
      }
      wrapped.complete = async (sessionId, state: NewLearningState) => {
        inFlight.current += 1
        completedHere.current = true
        try {
          const revision = await repository.complete(sessionId, state)
          own.current = { revision, state }
          return revision
        } finally {
          inFlight.current -= 1
        }
      }
      return wrapped
    },
    [evaluate],
  )

  const stop = useCallback(() => {
    abort.current?.abort()
    abort.current = null
  }, [])

  const start = useCallback(
    (repository: Pick<StudySessionRepository, 'watchStamp'>, sessionId: string, from: OwnSessionStamp) => {
      stop()
      own.current = from
      latest.current = undefined
      completedHere.current = false
      raised.current = false
      setChange(null)
      const controller = new AbortController()
      abort.current = controller
      void (async () => {
        try {
          for await (const stamp of repository.watchStamp(sessionId, controller.signal)) {
            latest.current = stamp
            evaluate()
          }
        } catch (error) {
          if (!controller.signal.aborted) log.error('watching the session failed', error)
        }
      })()
    },
    [evaluate, stop],
  )

  const keepHere = useCallback(() => {
    const row = latest.current
    if (row !== null && row !== undefined) own.current = { revision: row.revision, state: row.state }
    raised.current = false
    setChange(null)
  }, [])

  useEffect(() => stop, [stop])
  return { track, start, stop, change, keepHere }
}
