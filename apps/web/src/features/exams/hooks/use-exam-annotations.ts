import { useCallback, useState } from 'react'

import { browserDraftStorage } from '@/shared/lib/device-draft'

import {
  addHighlight as addHighlightTo,
  emptyAnnotations,
  isEliminated as isEliminatedIn,
  parseAnnotations,
  removeHighlight as removeHighlightFrom,
  toggleEliminated as toggleEliminatedIn,
  type AttemptAnnotations,
  type HighlightTone,
} from '../domain/exam-annotations'

export const EXAM_ANNOTATIONS_KEY_PREFIX = 'memox:exam-annotations:v1:'

export function annotationsKey(attemptId: string): string {
  return `${EXAM_ANNOTATIONS_KEY_PREFIX}${attemptId}`
}

export function readAttemptAnnotations(attemptId: string): AttemptAnnotations {
  try {
    const raw = browserDraftStorage()?.getItem(annotationsKey(attemptId)) ?? null
    return raw === null ? emptyAnnotations() : parseAnnotations(JSON.parse(raw))
  } catch {
    return emptyAnnotations()
  }
}

function writeAttemptAnnotations(attemptId: string, annotations: AttemptAnnotations): void {
  try {
    const storage = browserDraftStorage()
    const empty = Object.keys(annotations.eliminated).length === 0 && Object.keys(annotations.highlights).length === 0
    if (empty) storage?.removeItem(annotationsKey(attemptId))
    else storage?.setItem(annotationsKey(attemptId), JSON.stringify(annotations))
  } catch {
    return
  }
}

export function pruneAttemptAnnotations(attemptId: string): void {
  try {
    browserDraftStorage()?.removeItem(annotationsKey(attemptId))
  } catch {
    return
  }
}

export interface ExamAnnotations {
  annotations: AttemptAnnotations
  toggleEliminated: (questionRef: string, optionIndex: number) => void
  isEliminated: (questionRef: string, optionIndex: number) => boolean
  addHighlight: (scopeKey: string, start: number, end: number, tone: HighlightTone) => void
  removeHighlight: (scopeKey: string, id: string) => void
  clearAnnotations: () => void
}

type Held = { attemptId: string | null; annotations: AttemptAnnotations }

function heldFor(attemptId: string | null): Held {
  return { attemptId, annotations: attemptId === null ? emptyAnnotations() : readAttemptAnnotations(attemptId) }
}

export function useExamAnnotations(attemptId: string | null): ExamAnnotations {
  const [held, setHeld] = useState<Held>(() => heldFor(attemptId))
  let current = held
  if (held.attemptId !== attemptId) {
    current = heldFor(attemptId)
    setHeld(current)
  }

  const update = useCallback(
    (change: (annotations: AttemptAnnotations) => AttemptAnnotations) => {
      if (attemptId === null) return
      setHeld((previous) => {
        const base = previous.attemptId === attemptId ? previous.annotations : readAttemptAnnotations(attemptId)
        const next = change(base)
        if (next === base && previous.attemptId === attemptId) return previous
        writeAttemptAnnotations(attemptId, next)
        return { attemptId, annotations: next }
      })
    },
    [attemptId],
  )

  const annotations = current.annotations
  const toggleEliminated = useCallback((questionRef: string, optionIndex: number) => update((value) => toggleEliminatedIn(value, questionRef, optionIndex)), [update])
  const isEliminated = useCallback((questionRef: string, optionIndex: number) => isEliminatedIn(annotations, questionRef, optionIndex), [annotations])
  const addHighlight = useCallback((scopeKey: string, start: number, end: number, tone: HighlightTone) => update((value) => addHighlightTo(value, scopeKey, start, end, tone)), [update])
  const removeHighlight = useCallback((scopeKey: string, id: string) => update((value) => removeHighlightFrom(value, scopeKey, id)), [update])
  const clearAnnotations = useCallback(() => update(() => emptyAnnotations()), [update])

  return { annotations, toggleEliminated, isEliminated, addHighlight, removeHighlight, clearAnnotations }
}
