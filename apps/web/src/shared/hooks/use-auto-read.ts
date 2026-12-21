import { useCallback, useEffect, useRef } from 'react'
import { create } from 'zustand'

import { canSpeakLanguage, speak, stopSpeech, type Speak, type SpeechJob } from '@/shared/lib/speech'

export const useAutoReadStore = create<{ enabled: boolean }>(() => ({ enabled: false }))

export function useAutoRead(text: string, lang: string, speakText: Speak = speak): void {
  const enabled = useAutoReadStore((state) => state.enabled)
  useEffect(() => {
    if (!enabled || text === '' || !canSpeakLanguage(lang)) return
    let job: SpeechJob | undefined
    const timer = window.setTimeout(() => { job = speakText(text, lang) }, 0)
    return () => {
      window.clearTimeout(timer)
      if (job !== undefined) stopSpeech()
    }
  }, [enabled, text, lang, speakText])
}

export interface ReadFace {
  text: string
  lang: string
}

export function useReadAloud(speakText: Speak = speak): (face: ReadFace | null, then?: () => void, minMs?: number) => void {
  const alive = useRef(true)
  const jobs = useRef(new Set<SpeechJob>())
  const timers = useRef(new Set<number>())
  useEffect(() => {
    alive.current = true
    const activeJobs = jobs.current
    const activeTimers = timers.current
    return () => {
      alive.current = false
      for (const timer of activeTimers) window.clearTimeout(timer)
      activeTimers.clear()
      for (const job of activeJobs) job.cancel()
      activeJobs.clear()
    }
  }, [])
  return useCallback(
    (face, then, minMs = 0) => {
      const reading = face !== null && useAutoReadStore.getState().enabled && canSpeakLanguage(face.lang)
      let readDone = !reading
      let waitDone = minMs <= 0
      const fire = () => {
        if (readDone && waitDone && alive.current) then?.()
      }
      if (reading) {
        const job = speakText(face.text, face.lang)
        jobs.current.add(job)
        void job.finished.then(() => {
          jobs.current.delete(job)
          readDone = true
          fire()
        })
      }
      if (!waitDone) {
        const timer = window.setTimeout(() => {
          timers.current.delete(timer)
          waitDone = true
          fire()
        }, minMs)
        timers.current.add(timer)
      }
      fire()
    },
    [speakText],
  )
}
