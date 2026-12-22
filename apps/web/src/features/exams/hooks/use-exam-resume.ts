import { useCallback, useEffect, useRef } from 'react'
import { z } from 'zod'

import { readDeviceDraft, writeDeviceDraft } from '@/shared/lib/device-draft'
import { createLogger } from '@/shared/logging/logger'

import type { ExamBackend } from '../data/exam-backend'
import { exactAudioPositions } from '../domain/stored-json'

const log = createLogger('exam-attempt')

const MIRROR_PREFIX = 'studybloom.exam.resume.v1.'

export interface ResumePlace {
  ref: string | null
  positions: Record<string, number>
}

const resumeMirror = z.object({ ref: z.string().nullable(), positions: exactAudioPositions })

export function readResumeMirror(attemptId: string): ResumePlace | null {
  const text = readDeviceDraft(MIRROR_PREFIX + attemptId)
  if (text === '') return null
  try {
    const parsed = resumeMirror.safeParse(JSON.parse(text))
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

const snapshotKey = (ref: string | null, positions: Readonly<Record<string, number>>): string =>
  JSON.stringify([ref, Object.entries(positions).sort(([a], [b]) => a.localeCompare(b))])

export function useExamResume(
  attemptId: string,
  backend: ExamBackend | null,
  currentRef: () => string | null,
  isClosed: () => boolean,
) {
  const initialPositions = useRef<Record<string, number>>({})
  const audioPositions = useRef<Record<string, number>>({})
  const consumedMedia = useRef(new Set<string>())
  const seeded = useRef(false)
  const lastPersisted = useRef('')
  const inFlight = useRef<Promise<void> | null>(null)
  const inFlightKey = useRef('')
  const currentRefGetter = useRef(currentRef)
  const isClosedGetter = useRef(isClosed)
  useEffect(() => {
    currentRefGetter.current = currentRef
    isClosedGetter.current = isClosed
  })

  const seed = useCallback((ref: string | null, positions: Readonly<Record<string, number>> | undefined) => {
    const clean = { ...(positions ?? {}) }
    initialPositions.current = clean
    audioPositions.current = { ...clean }
    consumedMedia.current = new Set()
    seeded.current = true
    lastPersisted.current = snapshotKey(ref, clean)
  }, [])

  const persist = useCallback(
    (ref: string | null, immediate: boolean): Promise<void> | undefined => {
      if (!immediate || !seeded.current || backend?.saveResumeState === undefined || isClosedGetter.current()) return undefined
      const snapshot = { ...audioPositions.current }
      const key = snapshotKey(ref, snapshot)
      if (key === lastPersisted.current) return inFlightKey.current === key ? (inFlight.current ?? undefined) : undefined
      lastPersisted.current = key
      inFlightKey.current = key
      writeDeviceDraft(MIRROR_PREFIX + attemptId, JSON.stringify({ ref, positions: snapshot }))
      const run = backend
        .saveResumeState(attemptId, ref, snapshot)
        .then(() => {
          if (lastPersisted.current === key) writeDeviceDraft(MIRROR_PREFIX + attemptId, '')
        })
        .catch((error: unknown) => {
          if (lastPersisted.current === key) lastPersisted.current = ''
          log.warn('saving resume state failed', error)
        })
        .finally(() => {
          if (inFlight.current === run) inFlight.current = null
        })
      inFlight.current = run
      return run
    },
    [attemptId, backend],
  )

  useEffect(() => {
    const flushOnHide = () => {
      void persist(currentRefGetter.current(), true)
    }
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushOnHide()
    }
    window.addEventListener('pagehide', flushOnHide)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('pagehide', flushOnHide)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [persist])

  const audioPositionOf = useCallback(
    (mediaId: string) => (consumedMedia.current.has(mediaId) ? undefined : initialPositions.current[mediaId]),
    [],
  )

  const lastAudioPositionOf = useCallback((mediaId: string) => audioPositions.current[mediaId], [])

  const saveAudioPosition = useCallback(
    (mediaId: string, seconds: number, immediate = false) => {
      if (!Number.isFinite(seconds) || seconds < 0) return
      consumedMedia.current.add(mediaId)
      audioPositions.current = { ...audioPositions.current, [mediaId]: Math.floor(seconds * 10) / 10 }
      if (immediate) void persist(currentRefGetter.current(), true)
    },
    [persist],
  )

  return { seed, persist, audioPositionOf, lastAudioPositionOf, saveAudioPosition }
}
