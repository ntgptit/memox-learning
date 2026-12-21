import { useCallback, useEffect, useRef, useState } from 'react'

import type { Mark } from '../domain/exam-model'
import { useExamBackend } from './use-exam-backend'

export interface QuestionMarks {
  markOf: (ref: string) => Mark | undefined
  setMark: (ref: string, bookmarked: boolean, note: string) => Promise<void>
}

export function useQuestionMarks(versionId: string | null, initial: readonly Mark[] | null): QuestionMarks {
  const backend = useExamBackend()
  const [marks, setMarks] = useState<ReadonlyMap<string, Mark>>(new Map())
  const [seeded, setSeeded] = useState<readonly Mark[] | null>(null)
  if (initial !== seeded) {
    setSeeded(initial)
    setMarks(new Map((initial ?? []).map((mark) => [mark.ref, mark])))
  }
  const latest = useRef(marks)
  useEffect(() => {
    latest.current = marks
  })

  const setMark = useCallback(
    async (ref: string, bookmarked: boolean, note: string) => {
      if (backend === null || versionId === null) return
      const before = latest.current.get(ref)
      const trimmed = note.trim()
      const put = (mark: Mark | undefined) =>
        setMarks((previous) => {
          const next = new Map(previous)
          if (mark === undefined) next.delete(ref)
          else next.set(ref, mark)
          return next
        })
      put(!bookmarked && trimmed === '' ? undefined : { ref, bookmarked, note: trimmed })
      try {
        await backend.setMark(versionId, ref, bookmarked, trimmed)
      } catch (error) {
        put(before)
        throw error
      }
    },
    [backend, versionId],
  )

  const markOf = useCallback((ref: string) => marks.get(ref), [marks])
  return { markOf, setMark }
}
