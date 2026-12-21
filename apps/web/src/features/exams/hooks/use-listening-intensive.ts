import { useCallback, useMemo, useState } from 'react'

import { buildDictationExercise, gradeDictationInput, splitTranscriptLines, type DictationDifficulty, type DictationGrade, type DictationLine, type TranscriptLine } from '../domain/listening-intensive'

export type ListeningMode = 'dictation' | 'shadowing'

export interface ListeningIntensive {
  lines: readonly TranscriptLine[]
  exercise: readonly DictationLine[]
  mode: ListeningMode
  setMode: (mode: ListeningMode) => void
  difficulty: DictationDifficulty
  setDifficulty: (difficulty: DictationDifficulty) => void
  answers: Readonly<Record<string, string>>
  setAnswer: (blankId: string, value: string) => void
  grade: DictationGrade | null
  check: () => DictationGrade
  reset: () => void
  lineIndex: number
  currentLine: TranscriptLine | null
  goToLine: (index: number) => void
  shadowCounts: Readonly<Record<number, number>>
  markShadowed: (index?: number) => void
}

interface Session {
  key: string
  answers: Record<string, string>
  grade: DictationGrade | null
  lineIndex: number
  shadowCounts: Record<number, number>
}

const freshSession = (key: string): Session => ({ key, answers: {}, grade: null, lineIndex: 0, shadowCounts: {} })

export function useListeningIntensive(transcript: string, initialDifficulty: DictationDifficulty = 'medium', clipKey: string | null = null): ListeningIntensive {
  const [difficulty, setDifficulty] = useState<DictationDifficulty>(initialDifficulty)
  const [mode, setMode] = useState<ListeningMode>('dictation')
  const lines = useMemo(() => splitTranscriptLines(transcript), [transcript])
  const exercise = useMemo(() => buildDictationExercise(lines, difficulty), [lines, difficulty])
  const key = `${clipKey ?? ''}:${difficulty}:${transcript}`
  const [held, setHeld] = useState<Session>(() => freshSession(key))
  const session = held.key === key ? held : freshSession(key)
  const change = useCallback((update: (previous: Session) => Session) => setHeld((previous) => update(previous.key === key ? previous : freshSession(key))), [key])

  const setAnswer = useCallback((blankId: string, value: string) => change((previous) => ({ ...previous, grade: null, answers: { ...previous.answers, [blankId]: value } })), [change])

  const check = useCallback((): DictationGrade => {
    const grade = gradeDictationInput(exercise, session.answers)
    change((previous) => ({ ...previous, grade }))
    return grade
  }, [exercise, session.answers, change])

  const reset = useCallback(() => change(() => freshSession(key)), [change, key])

  const goToLine = useCallback(
    (index: number) => {
      if (lines.length === 0) return
      change((previous) => ({ ...previous, lineIndex: Math.max(0, Math.min(lines.length - 1, Math.trunc(index))) }))
    },
    [lines.length, change],
  )

  const markShadowed = useCallback(
    (index?: number) => {
      if (lines.length === 0) return
      change((previous) => {
        const target = index ?? previous.lineIndex
        return { ...previous, shadowCounts: { ...previous.shadowCounts, [target]: (previous.shadowCounts[target] ?? 0) + 1 } }
      })
    },
    [lines.length, change],
  )

  const lineIndex = lines.length === 0 ? 0 : Math.min(session.lineIndex, lines.length - 1)

  return {
    lines,
    exercise,
    mode,
    setMode,
    difficulty,
    setDifficulty,
    answers: session.answers,
    setAnswer,
    grade: session.grade,
    check,
    reset,
    lineIndex,
    currentLine: lines[lineIndex] ?? null,
    goToLine,
    shadowCounts: session.shadowCounts,
    markShadowed,
  }
}
