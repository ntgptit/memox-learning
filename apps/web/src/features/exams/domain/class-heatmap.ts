import { endOfDay } from 'date-fns/endOfDay'
import { isValid } from 'date-fns/isValid'
import { parse } from 'date-fns/parse'

export type HeatmapSeverity = 'critical' | 'watch' | 'solid'

export interface HeatmapQuestion {
  versionId: string
  ref: string
  number: number
  skill: string
  attemptCount: number
  wrongCount: number
  blankCount: number
  wrongRate: number
}

export interface HeatmapCell extends HeatmapQuestion {
  severity: HeatmapSeverity
}

export interface RemediationPick {
  versionId: string
  refs: string[]
}

export interface RemediationOptions {
  versionId?: string | null
  limit?: number
  includeWatch?: boolean
}

export interface SkillHeat {
  skill: string
  questionCount: number
  averageWrongRate: number
}

export interface ClassHeatmapSummary {
  questionCount: number
  critical: number
  watch: number
  solid: number
  averageWrongRate: number
  weakestSkill: string | null
  skills: SkillHeat[]
}

export const HEATMAP_CRITICAL_RATE = 0.6
export const HEATMAP_WATCH_RATE = 0.35
export const REMEDIATION_MAX_QUESTIONS = 50
const REMEDIATION_DEFAULT_QUESTIONS = 10

function roundRate(value: number): number {
  return Math.round(value * 10_000) / 10_000
}

function byNeed(a: HeatmapQuestion, b: HeatmapQuestion): number {
  return b.wrongRate - a.wrongRate || b.attemptCount - a.attemptCount || a.number - b.number || a.versionId.localeCompare(b.versionId)
}

export function classifyHeatmapSeverity(wrongRate: number): HeatmapSeverity {
  if (wrongRate >= HEATMAP_CRITICAL_RATE) return 'critical'
  if (wrongRate >= HEATMAP_WATCH_RATE) return 'watch'
  return 'solid'
}

export function heatmapCells(questions: readonly HeatmapQuestion[]): HeatmapCell[] {
  return questions
    .map((question) => ({ ...question, severity: classifyHeatmapSeverity(question.wrongRate) }))
    .toSorted((a, b) => a.versionId.localeCompare(b.versionId) || a.number - b.number)
}

export function pickRemediationRefs(questions: readonly HeatmapQuestion[], options: RemediationOptions = {}): RemediationPick | null {
  const limit = Math.min(REMEDIATION_MAX_QUESTIONS, Math.max(1, Math.floor(options.limit ?? REMEDIATION_DEFAULT_QUESTIONS)))
  const floor = options.includeWatch === false ? HEATMAP_CRITICAL_RATE : HEATMAP_WATCH_RATE
  const needing = questions.filter((question) => question.attemptCount > 0 && question.wrongRate >= floor).toSorted(byNeed)
  const versionId = options.versionId ?? needing[0]?.versionId ?? null
  if (versionId === null) return null
  const refs = [...new Set(needing.filter((question) => question.versionId === versionId).map((question) => question.ref))].slice(0, limit)
  return refs.length === 0 ? null : { versionId, refs }
}

export function summarizeClassHeatmap(questions: readonly HeatmapQuestion[]): ClassHeatmapSummary {
  const counts = { critical: 0, watch: 0, solid: 0 }
  const skills = new Map<string, { questionCount: number; total: number }>()
  let total = 0
  for (const question of questions) {
    counts[classifyHeatmapSeverity(question.wrongRate)] += 1
    total += question.wrongRate
    const skill = skills.get(question.skill) ?? { questionCount: 0, total: 0 }
    skills.set(question.skill, { questionCount: skill.questionCount + 1, total: skill.total + question.wrongRate })
  }
  const skillHeat = [...skills]
    .map(([skill, { questionCount, total: sum }]) => ({ skill, questionCount, averageWrongRate: roundRate(sum / questionCount) }))
    .toSorted((a, b) => b.averageWrongRate - a.averageWrongRate || a.skill.localeCompare(b.skill))
  return {
    questionCount: questions.length,
    ...counts,
    averageWrongRate: questions.length === 0 ? 0 : roundRate(total / questions.length),
    weakestSkill: skillHeat[0]?.skill ?? null,
    skills: skillHeat,
  }
}

export function dueAtOfDay(value: string): string | null {
  const day = parse(value.trim(), 'yyyy-MM-dd', new Date())
  return isValid(day) ? endOfDay(day).toISOString() : null
}
