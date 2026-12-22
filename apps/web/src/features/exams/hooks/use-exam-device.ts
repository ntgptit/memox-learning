import { useCallback, useEffect, useRef, useState } from 'react'

import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { getDeviceId } from '@/shared/lib/device-id'
import { createLogger } from '@/shared/logging/logger'

import { claimExamDevice, releaseExamDevice } from '../data/exam-device'

const log = createLogger('exam-device')

const HEARTBEAT_MS = 30_000

let lastRequest: Promise<unknown> = Promise.resolve()

function inOrder<T>(request: () => Promise<T>): Promise<T> {
  const next = lastRequest.then(request, request)
  lastRequest = next.catch(() => undefined)
  return next
}

export interface ExamDevice {
  taken: boolean
  checking: boolean
  retry: () => void
}

export function useExamDevice(attemptId: string | null, onRegained: () => void): ExamDevice {
  const [takenFor, setTakenFor] = useState<string | null>(null)
  const [checking, setChecking] = useState(false)
  const takenRef = useRef(false)
  const failureLoggedRef = useRef(false)
  const onRegainedRef = useRef(onRegained)
  useEffect(() => {
    onRegainedRef.current = onRegained
  })
  const claimRef = useRef<() => Promise<void>>(() => Promise.resolve())

  useEffect(() => {
    const client = getSupabaseClient()
    if (attemptId === null || client === null) return
    const deviceId = getDeviceId()
    const effect = new AbortController()
    const { signal } = effect
    failureLoggedRef.current = false
    takenRef.current = false
    const claim = async () => {
      try {
        const held = await inOrder(() => (signal.aborted ? Promise.resolve(true) : claimExamDevice(client, deviceId, attemptId)))
        if (signal.aborted) return
        const regained = held && takenRef.current
        takenRef.current = !held
        setTakenFor(held ? null : attemptId)
        if (regained) onRegainedRef.current()
      } catch (error) {
        if (!failureLoggedRef.current) log.warn('asking for the exam device failed', error)
        failureLoggedRef.current = true
      }
    }
    const ask = () => void claim()
    const onVisible = () => document.visibilityState === 'visible' && ask()
    claimRef.current = claim
    ask()
    const timer = window.setInterval(ask, HEARTBEAT_MS)
    window.addEventListener('online', ask)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      effect.abort()
      claimRef.current = () => Promise.resolve()
      window.clearInterval(timer)
      window.removeEventListener('online', ask)
      document.removeEventListener('visibilitychange', onVisible)
      inOrder(() => releaseExamDevice(client, deviceId, attemptId)).catch((error: unknown) => log.warn('freeing the exam device failed', error))
    }
  }, [attemptId])

  const retry = useCallback(() => {
    setChecking(true)
    void claimRef.current().finally(() => setChecking(false))
  }, [])

  return { taken: attemptId !== null && takenFor === attemptId, checking, retry }
}
