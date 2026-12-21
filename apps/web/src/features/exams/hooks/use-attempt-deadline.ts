import { useState } from 'react'

import { createLogger } from '@/shared/logging/logger'

import { audioDeadline } from '../domain/exam-clock'
import type { AttemptInfo } from '../domain/exam-model'
import { useExamBackend } from './use-exam-backend'

const log = createLogger('exam-attempt')

export interface AttemptDeadline {
  deadlineAt: string | null
  extendBy: ((deltaMs: number) => void) | undefined
  fitAudio: (durationSeconds: number) => void
}

export function useAttemptDeadline(attemptId: string, info: Pick<AttemptInfo, 'startedAt' | 'deadlineAt'> | null): AttemptDeadline {
  const backend = useExamBackend()
  const [moved, setMoved] = useState<{ attemptId: string; deadlineAt: string } | null>(null)
  const deadlineAt = moved?.attemptId === attemptId ? moved.deadlineAt : (info?.deadlineAt ?? null)
  const adopt = (next: string | null) => {
    if (next !== null) setMoved({ attemptId, deadlineAt: next })
  }
  const failed = (action: string) => (error: unknown) => {
    log.warn(`${action} the attempt deadline failed`, error)
    return null
  }
  const extend = backend?.extendDeadline
  const raise = backend?.raiseDeadline
  return {
    deadlineAt,
    extendBy:
      extend === undefined
        ? undefined
        : (deltaMs) => {
            if (deltaMs > 0) void extend(attemptId, deltaMs).catch(failed('extending')).then(adopt)
          },
    fitAudio: (durationSeconds) => {
      if (raise === undefined || info === null || deadlineAt === null) return
      const audioDeadlineAt = audioDeadline(info.startedAt, durationSeconds)
      if (audioDeadlineAt === null || Date.parse(audioDeadlineAt) <= Date.parse(deadlineAt)) return
      void raise(attemptId, audioDeadlineAt).catch(failed('raising')).then(adopt)
    },
  }
}
