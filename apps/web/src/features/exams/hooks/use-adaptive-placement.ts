import { useCallback, useMemo, useState } from 'react'

import { useLocalDatabase, type LocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useLiveRead } from '@/shared/hooks/use-live-read'

import { readDownloadedExamSources } from '../data/exam-sprint-sources'
import {
  buildPlacementReport,
  INITIAL_ABILITY,
  isPlacementComplete,
  placementItemKey,
  placementPoolFromSources,
  selectNextPlacementItem,
  updateAbilityScore,
  type AbilityState,
  type PlacementItem,
  type PlacementReport,
  type PlacementResponse,
  type PlacementScale,
} from '../domain/adaptive-placement'
import { isAnswerCorrect } from '../domain/exam-grading'
import type { AnswerValue } from '../domain/exam-model'
import { MICRO_SPRINT_TABLES } from './use-micro-sprint'

export const PLACEMENT_SECONDS = 600

export type PlacementStatus = 'loading' | 'error' | 'empty' | 'running' | 'complete'

export interface PlacementAnswer {
  value: AnswerValue | null
  checked: boolean
  correct: boolean | null
}

export interface AdaptivePlacement {
  status: PlacementStatus
  poolSize: number
  current: PlacementItem | null
  answer: PlacementAnswer
  ability: AbilityState
  responses: readonly PlacementResponse[]
  report: PlacementReport | null
  durationSeconds: number
  select: (value: AnswerValue) => void
  check: () => boolean | null
  next: () => void
  finish: () => void
  restart: () => void
}

interface PlacementRun {
  key: string
  ability: AbilityState
  responses: PlacementResponse[]
  currentKey: string | null
  answer: PlacementAnswer
  finished: boolean
}

const NO_ANSWER: PlacementAnswer = { value: null, checked: false, correct: null }
const NO_ITEMS: readonly PlacementItem[] = []

const freshRun = (key: string): PlacementRun => ({ key, ability: INITIAL_ABILITY, responses: [], currentKey: null, answer: NO_ANSWER, finished: false })

function scaleKey(scale: PlacementScale | null): string {
  if (scale === null) return 'none'
  return `${String(scale.maxScore)}/${scale.levelBands.map((band) => `${String(band.level)}@${String(band.minTotal)}`).join(',')}`
}

export function useAdaptivePlacement(scale: PlacementScale | null, versionIds: readonly string[] | null = null): AdaptivePlacement {
  const database = useLocalDatabase()
  const [round, setRound] = useState(0)
  const versionKey = versionIds === null ? '*' : versionIds.toSorted().join(',')
  const key = `${String(round)}|${versionKey}|${scaleKey(scale)}`
  const load = useCallback(
    async (db: LocalDatabase) => {
      const sources = await readDownloadedExamSources(db)
      const allowed = versionKey === '*' ? null : new Set(versionKey === '' ? [] : versionKey.split(','))
      return { key, pool: placementPoolFromSources(allowed === null ? sources : sources.filter((source) => allowed.has(source.versionId))) }
    },
    [key, versionKey],
  )
  const read = useLiveRead(database, load, MICRO_SPRINT_TABLES, 500, key)
  const [built, setBuilt] = useState<{ key: string; pool: readonly PlacementItem[] } | null>(null)
  if (read.status === 'ready' && read.data.key === key && built?.key !== key) setBuilt(read.data)
  const pool = built?.key === key ? built.pool : NO_ITEMS

  const [held, setHeld] = useState<PlacementRun>(() => freshRun(key))
  const run = held.key === key ? held : freshRun(key)
  const change = useCallback((update: (previous: PlacementRun) => PlacementRun) => setHeld((previous) => update(previous.key === key ? previous : freshRun(key))), [key])

  const answeredKeys = useMemo(() => run.responses.map((response) => `${response.versionId}:${response.ref}`), [run.responses])
  const remaining = pool.length - run.responses.length
  const complete = pool.length > 0 && (run.finished || isPlacementComplete(run.ability, remaining))
  const chosen = run.currentKey === null ? null : (pool.find((item) => placementItemKey(item) === run.currentKey) ?? null)
  const reviewing = run.answer.checked ? chosen : null
  const current = reviewing ?? (complete ? null : (chosen ?? selectNextPlacementItem(pool, answeredKeys, run.ability.abilityScore)))

  const select = useCallback(
    (value: AnswerValue) => {
      if (current === null) return
      change((previous) => (previous.answer.checked ? previous : { ...previous, currentKey: placementItemKey(current), answer: { value, checked: false, correct: null } }))
    },
    [current, change],
  )

  const check = useCallback((): boolean | null => {
    if (current === null || run.answer.value === null) return null
    if (run.answer.checked) return run.answer.correct
    const correct = isAnswerCorrect(current.step.question.type, current.rightAnswer, run.answer.value)
    change((previous) => ({
      ...previous,
      currentKey: placementItemKey(current),
      ability: updateAbilityScore(previous.ability, current.difficulty, correct, scale),
      responses: [...previous.responses, { ref: current.ref, versionId: current.versionId, skill: current.skill, difficulty: current.difficulty, correct }],
      answer: { value: previous.answer.value, checked: true, correct },
    }))
    return correct
  }, [current, run.answer, change, scale])

  const next = useCallback(() => change((previous) => (previous.answer.checked ? { ...previous, currentKey: null, answer: NO_ANSWER } : previous)), [change])
  const finish = useCallback(() => change((previous) => ({ ...previous, finished: true, currentKey: null, answer: NO_ANSWER })), [change])
  const restart = useCallback(() => setRound((previous) => previous + 1), [])

  const report = useMemo(() => (complete ? buildPlacementReport(run.responses, scale) : null), [complete, run.responses, scale])
  const loaded = built?.key === key
  const status: PlacementStatus = !loaded ? (read.status === 'error' ? 'error' : 'loading') : pool.length === 0 ? 'empty' : complete && reviewing === null ? 'complete' : 'running'

  return { status, poolSize: pool.length, current, answer: run.answer, ability: run.ability, responses: run.responses, report, durationSeconds: PLACEMENT_SECONDS, select, check, next, finish, restart }
}
