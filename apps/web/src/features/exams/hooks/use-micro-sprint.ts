import { useCallback, useMemo, useState } from 'react'

import { useAuth } from '@/features/auth'
import { useLocalDatabase, type LocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useLiveRead } from '@/shared/hooks/use-live-read'

import { listMistakeVault, recordAttemptMistakes, reviewMistakeEntry } from '../data/exam-mistake-store'
import { readDownloadedExamSources } from '../data/exam-sprint-sources'
import { hasAnswer, type AnswerValue } from '../domain/exam-model'
import {
  gradeSprintAnswer,
  MICRO_SPRINT_SECONDS,
  planMicroSprint,
  sprintStepKey,
  summarizeMicroSprint,
  type MicroSprintFilter,
  type MicroSprintStep,
  type MicroSprintSummary,
  type SprintAnswer,
} from '../domain/micro-sprint'

export const MICRO_SPRINT_TABLES = ['exam_versions', 'exam_version_contents', 'exam_version_keys', 'exam_version_transcripts'] as const

export type MicroSprintStatus = 'loading' | 'error' | 'empty' | 'ready'

export interface MicroSprint {
  status: MicroSprintStatus
  targetMissing: boolean
  steps: readonly MicroSprintStep[]
  index: number
  current: MicroSprintStep | null
  answers: Readonly<Record<string, SprintAnswer>>
  summary: MicroSprintSummary
  durationSeconds: number
  startedAt: number
  select: (value: AnswerValue) => void
  check: () => boolean | null
  goTo: (index: number) => void
  reload: () => void
}

interface SprintRun {
  key: string
  index: number
  answers: Record<string, SprintAnswer>
}

const NO_STEPS: readonly MicroSprintStep[] = []
const NO_REFS: readonly string[] = []

interface BuiltSprint {
  key: string
  steps: readonly MicroSprintStep[]
  startedAt: number
  targetMissing: boolean
}

export function useMicroSprint(filter: MicroSprintFilter, now: () => Date = () => new Date()): MicroSprint {
  const database = useLocalDatabase()
  const { state: auth } = useAuth()
  const userId = auth.status === 'signedIn' ? auth.session.user.id : null
  const [round, setRound] = useState(0)
  const { skill = null, count, prioritizeMistakes, focusInstruction = null, versionId = null, questionRef = null, refs = NO_REFS } = filter
  const refsKey = refs.join(',')
  const filterKey = `${skill ?? 'all'}:${String(count ?? '')}:${String(prioritizeMistakes ?? '')}:${focusInstruction ?? ''}:${versionId ?? ''}:${questionRef ?? ''}:${refsKey}`
  const key = `${userId ?? ''}:${filterKey}:${String(round)}`

  const load = useCallback(
    async (db: LocalDatabase) => {
      if (userId === null) return { key, steps: [] as MicroSprintStep[], startedAt: 0, targetMissing: false }
      const [sources, mistakes] = [await readDownloadedExamSources(db), await listMistakeVault(db, userId)]
      const startedAt = now().getTime()
      const targetRefs = refsKey === '' ? NO_REFS : refsKey.split(',')
      const plan = planMicroSprint(sources, mistakes, { skill, count, prioritizeMistakes, focusInstruction, versionId, questionRef, refs: targetRefs }, startedAt, round)
      return { key, steps: plan.steps, startedAt, targetMissing: plan.targetMissing }
    },
    [key, userId, skill, count, prioritizeMistakes, focusInstruction, versionId, questionRef, refsKey, round, now],
  )
  const read = useLiveRead(userId === null ? null : database, load, MICRO_SPRINT_TABLES, 500, key)
  const [built, setBuilt] = useState<BuiltSprint | null>(null)
  if (read.status === 'ready' && read.data.key === key && built?.key !== key) setBuilt(read.data)
  const ready = built?.key === key ? built : null
  const steps = ready?.steps ?? NO_STEPS
  const startedAt = ready?.startedAt ?? 0

  const [held, setHeld] = useState<SprintRun>({ key, index: 0, answers: {} })
  const run = held.key === key ? held : { key, index: 0, answers: {} }
  const index = steps.length === 0 ? 0 : Math.min(run.index, steps.length - 1)
  const current = steps[index] ?? null

  const change = useCallback(
    (update: (previous: SprintRun) => SprintRun) => setHeld((previous) => update(previous.key === key ? previous : { key, index: 0, answers: {} })),
    [key],
  )

  const goTo = useCallback(
    (target: number) => {
      if (steps.length === 0) return
      const clamped = Math.max(0, Math.min(steps.length - 1, Math.trunc(target)))
      change((previous) => ({ ...previous, index: clamped }))
    },
    [steps.length, change],
  )

  const select = useCallback(
    (value: AnswerValue) => {
      if (current === null) return
      const ref = sprintStepKey(current)
      change((previous) => (previous.answers[ref]?.checked === true ? previous : { ...previous, answers: { ...previous.answers, [ref]: { value, checked: false, correct: null } } }))
    },
    [current, change],
  )

  const remember = useCallback(
    (step: MicroSprintStep, correct: boolean) => {
      if (database === null || userId === null) return
      const at = now().toISOString()
      const write =
        step.mistakeId !== null
          ? reviewMistakeEntry(database, userId, step.mistakeId, correct, at)
          : correct
            ? null
            : recordAttemptMistakes(database, userId, step.examId, step.versionId, [{ questionRef: step.step.question.ref, skill: step.step.group.skill }], at)
      void write?.catch(() => undefined)
    },
    [database, userId, now],
  )

  const check = useCallback((): boolean | null => {
    if (current === null) return null
    const ref = sprintStepKey(current)
    const answer = run.answers[ref]
    if (answer === undefined || !hasAnswer(answer.value)) return null
    if (answer.checked) return answer.correct
    const correct = gradeSprintAnswer(current, answer.value)
    change((previous) => ({ ...previous, answers: { ...previous.answers, [ref]: { value: answer.value, checked: true, correct } } }))
    remember(current, correct)
    return correct
  }, [current, run.answers, change, remember])

  const reload = useCallback(() => setRound((previous) => previous + 1), [])
  const summary = useMemo(() => summarizeMicroSprint(steps, run.answers), [steps, run.answers])
  const status: MicroSprintStatus = ready !== null ? (steps.length === 0 ? 'empty' : 'ready') : read.status === 'error' ? 'error' : 'loading'

  return { status, targetMissing: ready?.targetMissing ?? false, steps, index, current, answers: run.answers, summary, durationSeconds: MICRO_SPRINT_SECONDS, startedAt, select, check, goTo, reload }
}
