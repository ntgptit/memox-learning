import { useEffect, useMemo, useRef, useState } from 'react'

import { readDeviceDraft, writeDeviceDraft } from '@/shared/lib/device-draft'

import { crossedWarning } from '../domain/exam-clock'
import { practiceClock } from '../domain/attempt-settings'

const TICK_MS = 1000
const LONGEST_TICK_MS = 2 * TICK_MS
const SAVE_EVERY_MS = 15_000
const STORAGE_PREFIX = 'studybloom.exam.practice-time.v1.'

function storedPracticeTime(storageKey: string | null): number {
  if (storageKey === null) return 0
  const stored = Number(readDeviceDraft(STORAGE_PREFIX + storageKey))
  return Number.isFinite(stored) && stored > 0 ? stored : 0
}

function storePracticeTime(storageKey: string | null, activeMs: number): void {
  if (storageKey !== null) writeDeviceDraft(STORAGE_PREFIX + storageKey, String(Math.round(activeMs)))
}

export function clearPracticeTime(storageKey: string): void {
  writeDeviceDraft(STORAGE_PREFIX + storageKey, '')
}

export interface PracticeClockInput {
  limitMs: number
  initialActiveMs: number
  running: boolean
  paused: boolean
  save: (activeMs: number) => Promise<void> | void
  onTimeUp: () => void
  storageKey?: string | null
}

export interface PracticeClock {
  remainingMs: number
  overtimeMs: number
  warningMs: number | null
  saveNow: () => Promise<void> | void
}

const isShown = () => document.visibilityState === 'visible'

export function usePracticeClock({ limitMs, initialActiveMs: loadedActiveMs, running, paused, save, onTimeUp, storageKey = null }: PracticeClockInput): PracticeClock {
  const storedMs = useMemo(() => storedPracticeTime(storageKey), [storageKey])
  const initialActiveMs = Math.max(loadedActiveMs, storedMs)
  const [activeMs, setActiveMs] = useState(initialActiveMs)
  const [warningMs, setWarningMs] = useState<number | null>(null)
  const [floorMs, setFloorMs] = useState(initialActiveMs)
  if (initialActiveMs > floorMs) setFloorMs(initialActiveMs)
  const activeRef = useRef(initialActiveMs)
  const savedRef = useRef(initialActiveMs)
  const firedRef = useRef(false)
  const lastTickRef = useRef(0)
  const pausedRef = useRef(paused)
  const latest = useRef({ save, onTimeUp, limitMs, storageKey })
  useEffect(() => {
    pausedRef.current = paused
    latest.current = { save, onTimeUp, limitMs, storageKey }
  })

  useEffect(() => {
    if (initialActiveMs <= activeRef.current) return
    activeRef.current = initialActiveMs
    savedRef.current = Math.max(savedRef.current, initialActiveMs)
  }, [initialActiveMs])

  useEffect(() => {
    if (!running) return
    const flush = () => {
      if (activeRef.current <= savedRef.current) return
      savedRef.current = activeRef.current
      latest.current.save(activeRef.current)
    }
    lastTickRef.current = Date.now()
    const timer = window.setInterval(() => {
      const now = Date.now()
      const delta = Math.min(LONGEST_TICK_MS, Math.max(0, now - lastTickRef.current))
      lastTickRef.current = now
      if (pausedRef.current || !isShown()) return
      const before = activeRef.current
      activeRef.current = before + delta
      setActiveMs(activeRef.current)
      storePracticeTime(latest.current.storageKey, activeRef.current)
      const { limitMs: limit } = latest.current
      const warning = crossedWarning(limit - before, limit - activeRef.current)
      if (warning !== null) setWarningMs(warning)
      if (activeRef.current - savedRef.current >= SAVE_EVERY_MS) flush()
      if (activeRef.current >= limit && !firedRef.current) {
        firedRef.current = true
        latest.current.onTimeUp()
      }
    }, TICK_MS)
    const onVisibility = () => {
      lastTickRef.current = Date.now()
      if (!isShown()) flush()
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', flush)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [running])

  const saveNow = () => {
    savedRef.current = Math.max(savedRef.current, activeRef.current)
    return latest.current.save(activeRef.current)
  }

  return { ...practiceClock(limitMs, Math.max(activeMs, floorMs)), warningMs, saveNow }
}
