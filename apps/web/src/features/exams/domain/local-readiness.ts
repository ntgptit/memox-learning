import type { ScoringBand } from './exam-grading'
import type { LevelBand } from './exam-model'
import { formatIdOf, type HistoryEntry } from './local-exam-records'
import { arrayOf, objectOf, type FormatRow, type JsonObject } from './local-exam-rows'
import { normalizeInstruction } from './micro-sprint'
import { RECENT_ATTEMPTS, type ReadinessAttempt, type ReadinessWeakGroup } from './readiness'

export interface ReadinessData {
  attempts: ReadinessAttempt[]
  levelBands: LevelBand[]
  weakGroups: ReadinessWeakGroup[]
}

export interface ReadinessSelection {
  entries: HistoryEntry[]
  attempts: ReadinessAttempt[]
  levelBands: LevelBand[]
}

const scaleKeyOf = (entry: HistoryEntry) => `${entry.version.scaleId}:${entry.version.blueprintVersion ?? ''}`

export function readinessSelection(
  history: readonly HistoryEntry[],
  formats: readonly FormatRow[],
  formatId: string,
  bands: readonly (ScoringBand & { scaleId: string })[],
): ReadinessSelection {
  const graded = history
    .filter((entry) => entry.attempt.mode === 'mock' && entry.attempt.skill === null && entry.result !== null && entry.attempt.submittedAt !== null)
    .filter((entry) => formatIdOf(entry.version, formats) === formatId)
    .toSorted((a, b) => (b.attempt.submittedAt ?? '').localeCompare(a.attempt.submittedAt ?? ''))
  const latest = graded[0]
  if (latest === undefined) return { entries: [], attempts: [], levelBands: [] }
  const scaleKey = scaleKeyOf(latest)
  const entries = graded.filter((entry) => scaleKeyOf(entry) === scaleKey).slice(0, RECENT_ATTEMPTS)
  return {
    entries,
    attempts: entries.map((entry) => ({ totalScore: entry.result?.totalScore ?? 0, maxScore: entry.result?.maxScore ?? 0, submittedAt: entry.attempt.submittedAt ?? '' })),
    levelBands: bands
      .filter((band) => band.scaleId === latest.version.scaleId && band.level > 0)
      .map((band) => ({ level: band.level, minTotal: band.minTotal }))
      .toSorted((a, b) => a.level - b.level),
  }
}

const LEADING_RANGE = /^[\s※]*\[[^\]]*\]\s*/u

interface QuestionType {
  skill: ReadinessWeakGroup['skill']
  key: string
  instruction: string
  focus: string
}

function questionTypes(snapshot: JsonObject): Map<string, QuestionType> {
  const byQuestion = new Map<string, QuestionType>()
  for (const raw of arrayOf(snapshot.groups)) {
    const group = objectOf(raw)
    const focus = String(group.instruction ?? '').trim()
    const normalized = normalizeInstruction(focus)
    if (normalized === '') continue
    const skill = group.skill === 'listening' ? 'listening' : 'reading'
    const type = { skill, key: `${skill}:${normalized}`, instruction: focus.replace(LEADING_RANGE, '').trim(), focus } as const
    for (const question of arrayOf(group.questions)) byQuestion.set(String(objectOf(question).ref ?? ''), type)
  }
  return byQuestion
}

export function readinessWeakGroups(entries: readonly HistoryEntry[], snapshotOf: (versionId: string) => JsonObject | null): ReadinessWeakGroup[] {
  const totals = new Map<string, ReadinessWeakGroup>()
  for (const entry of entries) {
    const snapshot = snapshotOf(entry.version.id)
    if (snapshot === null || entry.result === null) continue
    const types = questionTypes(snapshot)
    const seen = new Set<string>()
    for (const raw of entry.result.detail) {
      const type = types.get(String(raw.ref ?? ''))
      if (type === undefined) continue
      const found = totals.get(type.key) ?? { ref: type.key, skill: type.skill, instruction: type.instruction, focus: type.focus, right: 0, total: 0, lostPoints: 0, attempts: 0 }
      const correct = raw.correct === true
      found.total += 1
      found.right += correct ? 1 : 0
      found.lostPoints += correct ? 0 : Math.max(0, Number(raw.points ?? 0))
      if (!seen.has(type.key)) {
        seen.add(type.key)
        found.attempts += 1
      }
      totals.set(type.key, found)
    }
  }
  return [...totals.values()]
}
