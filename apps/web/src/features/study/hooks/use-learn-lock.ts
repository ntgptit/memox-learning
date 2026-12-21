import { useCallback, useEffect, useRef, useState } from 'react'

import { acquireExclusiveLock, type ExclusiveLock } from '@/shared/lib/exclusive-lock'
import { createLogger } from '@/shared/logging/logger'

import type { LearningScope } from '../domain/session-state'

const log = createLogger('learn-lock')

export function learnLockName(ownerId: string, scope: LearningScope): string {
  return `studybloom.learn.${ownerId}.${typeof scope === 'string' ? `deck:${scope}` : `root:${scope.firstLanguageId}:${scope.secondLanguageId}`}`
}

export type LearnLockStatus = 'pending' | 'held' | 'busy' | 'lost'

export interface LearnLock {
  status: LearnLockStatus
  epoch: number
  takeOver: () => Promise<void>
  mayWrite: () => boolean
}

export function useLearnLock(name: string): LearnLock {
  const [answer, setAnswer] = useState<{ name: string; status: LearnLockStatus }>({ name, status: 'pending' })
  const status = answer.name === name ? answer.status : 'pending'
  const [epoch, setEpoch] = useState(0)
  const heldRef = useRef(false)
  const lockRef = useRef<ExclusiveLock | null>(null)

  const adopt = useCallback((lock: ExclusiveLock, forName: string) => {
    lockRef.current = lock
    heldRef.current = true
    setAnswer({ name: forName, status: 'held' })
    setEpoch((value) => value + 1)
    void lock.lost.then(() => {
      if (lockRef.current !== lock) return
      heldRef.current = false
      log.info('the learn lock was taken by another tab')
      setAnswer({ name: forName, status: 'lost' })
    })
  }, [])

  useEffect(() => {
    const request = { cancelled: false }
    const timer = window.setTimeout(() => {
      acquireExclusiveLock(name).then((lock) => {
        if (lock === null) return request.cancelled ? undefined : setAnswer({ name, status: 'busy' })
        if (request.cancelled) return lock.release()
        adopt(lock, name)
      })
    }, 0)
    return () => {
      window.clearTimeout(timer)
      request.cancelled = true
      lockRef.current?.release()
      lockRef.current = null
    }
  }, [name, adopt])

  const takeOver = useCallback(async () => {
    const lock = await acquireExclusiveLock(name, { steal: true })
    if (lock !== null) adopt(lock, name)
  }, [adopt, name])

  const mayWrite = useCallback(() => heldRef.current, [])
  return { status, epoch, takeOver, mayWrite }
}
