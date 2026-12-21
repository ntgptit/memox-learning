export type Skill = 'listening' | 'reading' | 'writing'

export type BlueprintStatus = 'draft' | 'active' | 'retired'

export interface SectionDraft {
  skill: Skill
  questionCount: number
  durationSeconds: number
  maxScore: number
}

export interface BandDraft {
  level: number
  minTotal: number
}

export const SKILLS: readonly Skill[] = ['listening', 'reading', 'writing']

export function sectionTotals(sections: readonly SectionDraft[]): { questions: number; score: number; seconds: number } {
  return sections.reduce(
    (total, section) => ({ questions: total.questions + section.questionCount, score: total.score + section.maxScore, seconds: total.seconds + section.durationSeconds }),
    { questions: 0, score: 0, seconds: 0 },
  )
}

export type SectionProblem = 'empty' | 'duplicateSkill' | 'number'

export function sectionProblems(sections: readonly SectionDraft[]): SectionProblem[] {
  const problems: SectionProblem[] = []
  if (sections.length === 0) problems.push('empty')
  if (new Set(sections.map((section) => section.skill)).size !== sections.length) problems.push('duplicateSkill')
  if (sections.some((section) => !(section.questionCount > 0 && section.durationSeconds > 0 && section.maxScore > 0))) problems.push('number')
  return problems
}

export type BandProblem = 'empty' | 'duplicateLevel' | 'order' | 'start' | 'beyondTotal'

export function bandProblems(bands: readonly BandDraft[], totalScore: number | null): BandProblem[] {
  const problems: BandProblem[] = []
  if (bands.length === 0) return ['empty']
  if (new Set(bands.map((band) => band.level)).size !== bands.length) problems.push('duplicateLevel')
  const byLevel = [...bands].sort((a, b) => a.level - b.level)
  if (byLevel.some((band, index) => index > 0 && band.minTotal <= (byLevel[index - 1]?.minTotal ?? -1))) problems.push('order')
  if (Math.min(...bands.map((band) => band.minTotal)) !== 0) problems.push('start')
  if (totalScore !== null && Math.max(...bands.map((band) => band.minTotal)) > totalScore) problems.push('beyondTotal')
  return problems
}

export function activationProblems(sections: readonly SectionDraft[], bands: readonly BandDraft[]): (SectionProblem | BandProblem)[] {
  return [...sectionProblems(sections), ...bandProblems(bands, sectionTotals(sections).score)]
}

export interface BlueprintStep {
  to: BlueprintStatus
}

export function blueprintSteps(status: BlueprintStatus): readonly BlueprintStep[] {
  if (status === 'draft') return [{ to: 'active' }]
  if (status === 'active') return [{ to: 'retired' }]
  return []
}

export const toMinutes = (seconds: number): number => Math.round(seconds / 60)
export const toSeconds = (minutes: number): number => Math.round(minutes * 60)
