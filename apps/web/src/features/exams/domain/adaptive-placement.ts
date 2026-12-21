import { questionSteps, type LevelBand, type QuestionStep, type RightAnswer, type Skill } from './exam-model'
import type { DownloadedExamSource } from './micro-sprint'

export const PLACEMENT_MIN_ITEMS = 12
export const PLACEMENT_MAX_ITEMS = 15
export const PLACEMENT_START_ABILITY = 50
export const PLACEMENT_TARGET_CONFIDENCE = 0.75
export const STUDY_PATH_DAYS = 7

const ABILITY_MIN = 0
const ABILITY_MAX = 100
const LOGISTIC_SCALE = 18
const K_START = 24
const K_FLOOR = 8
const CONFIDENCE_PRIOR = 4
const EASIEST_DIFFICULTY = 10
const HARDEST_DIFFICULTY = 90
const SKILLS: readonly Skill[] = ['listening', 'reading']

export interface PlacementItem {
  ref: string
  versionId: string
  skill: Skill
  difficulty: number
  step: QuestionStep
  rightAnswer: RightAnswer
  explanation: string
  transcript: string
  groupInstruction: string
}

export interface PlacementResponse {
  ref: string
  versionId: string
  skill: Skill
  difficulty: number
  correct: boolean
}

export interface PlacementScale {
  levelBands: readonly LevelBand[]
  maxScore: number
}

export interface AbilityState {
  abilityScore: number
  answered: number
  confidence: number
  estimatedBandIndex: number | null
}

export type StudyActivity = 'micro_sprint' | 'mistake_review' | 'srs_review' | 'story' | 'ebook' | 'mock_exam'

export interface StudyPathTask {
  activity: StudyActivity
  skill: Skill | null
  minutes: number
}

export interface StudyPathDay {
  day: number
  focusSkill: Skill
  tasks: StudyPathTask[]
}

export interface PlacementReport {
  abilityScore: number
  estimatedLevel: number | null
  estimatedBandIndex: number | null
  confidence: number
  answered: number
  correct: number
  skillScores: Record<Skill, number>
  weakestSkill: Skill
  recommendedPath: StudyPathDay[]
}

export const INITIAL_ABILITY: AbilityState = { abilityScore: PLACEMENT_START_ABILITY, answered: 0, confidence: 0, estimatedBandIndex: null }

export function placementItemKey(item: Pick<PlacementItem, 'versionId' | 'ref'>): string {
  return `${item.versionId}:${item.ref}`
}

const clampAbility = (value: number) => Math.min(ABILITY_MAX, Math.max(ABILITY_MIN, value))
const round1 = (value: number) => Math.round(value * 10) / 10

function difficultyAt(index: number, count: number): number {
  if (count <= 1) return PLACEMENT_START_ABILITY
  return Math.round(EASIEST_DIFFICULTY + ((HARDEST_DIFFICULTY - EASIEST_DIFFICULTY) * index) / (count - 1))
}

export function placementPoolFromSources(sources: readonly DownloadedExamSource[]): PlacementItem[] {
  const pool: PlacementItem[] = []
  for (const source of sources) {
    const steps = questionSteps(source.groups).filter((step) => source.keys[step.question.ref] !== undefined)
    for (const skill of SKILLS) {
      const ofSkill = steps.filter((step) => step.group.skill === skill).toSorted((a, b) => a.question.number - b.question.number)
      ofSkill.forEach((step, index) => {
        const key = source.keys[step.question.ref]
        if (key === undefined) return
        pool.push({
          ref: step.question.ref,
          versionId: source.versionId,
          skill,
          difficulty: difficultyAt(index, ofSkill.length),
          step,
          rightAnswer: key.rightAnswer,
          explanation: key.explanation,
          transcript: source.transcripts[step.group.ref] ?? '',
          groupInstruction: step.group.instruction,
        })
      })
    }
  }
  return pool
}

export function expectedCorrect(abilityScore: number, difficulty: number): number {
  return 1 / (1 + Math.exp(-(abilityScore - difficulty) / LOGISTIC_SCALE))
}

export function confidenceAfter(answered: number): number {
  return answered <= 0 ? 0 : Math.round((answered / (answered + CONFIDENCE_PRIOR)) * 100) / 100
}

export function bandIndexOf(abilityScore: number, scale: PlacementScale | null): number | null {
  if (scale === null || scale.maxScore <= 0 || scale.levelBands.length === 0) return null
  const projected = (clampAbility(abilityScore) / ABILITY_MAX) * scale.maxScore
  const bands = scale.levelBands.map((band, index) => ({ band, index })).toSorted((a, b) => a.band.minTotal - b.band.minTotal)
  let found: number | null = null
  for (const { band, index } of bands) if (projected >= band.minTotal) found = index
  return found
}

export function updateAbilityScore(current: AbilityState, itemDifficulty: number, correct: boolean, scale: PlacementScale | null = null): AbilityState {
  const answered = current.answered + 1
  const k = Math.max(K_FLOOR, K_START / Math.sqrt(answered))
  const surprise = (correct ? 1 : 0) - expectedCorrect(current.abilityScore, itemDifficulty)
  const abilityScore = round1(clampAbility(current.abilityScore + k * surprise))
  return { abilityScore, answered, confidence: confidenceAfter(answered), estimatedBandIndex: bandIndexOf(abilityScore, scale) }
}

export function isPlacementComplete(state: Pick<AbilityState, 'answered' | 'confidence'>, remainingItems: number): boolean {
  if (remainingItems <= 0) return true
  if (state.answered >= PLACEMENT_MAX_ITEMS) return true
  return state.answered >= PLACEMENT_MIN_ITEMS && state.confidence >= PLACEMENT_TARGET_CONFIDENCE
}

export function selectNextPlacementItem(pool: readonly PlacementItem[], answeredRefs: Iterable<string>, abilityScore: number): PlacementItem | null {
  const answered = new Set(answeredRefs)
  const counts: Record<Skill, number> = { listening: 0, reading: 0 }
  for (const item of pool) if (answered.has(placementItemKey(item))) counts[item.skill] += 1
  const open = pool.filter((item) => !answered.has(placementItemKey(item)))
  if (open.length === 0) return null
  const order = SKILLS.toSorted((a, b) => counts[a] - counts[b] || SKILLS.indexOf(a) - SKILLS.indexOf(b))
  for (const skill of order) {
    const candidates = open.filter((item) => item.skill === skill)
    if (candidates.length === 0) continue
    return candidates.toSorted((a, b) => Math.abs(a.difficulty - abilityScore) - Math.abs(b.difficulty - abilityScore) || placementItemKey(a).localeCompare(placementItemKey(b)))[0] ?? null
  }
  return null
}

function replay(responses: readonly PlacementResponse[], scale: PlacementScale | null): AbilityState {
  return responses.reduce((state, response) => updateAbilityScore(state, response.difficulty, response.correct, scale), INITIAL_ABILITY)
}

const MICRO_SPRINT_MINUTES = 10
const SRS_MINUTES = 10
const MISTAKE_MINUTES = 5
const READING_MATERIAL_MINUTES = 15
const MOCK_MINUTES = 30

function materialFor(skill: Skill): StudyActivity {
  return skill === 'listening' ? 'story' : 'ebook'
}

export function buildStudyPath(skillScores: Record<Skill, number>): StudyPathDay[] {
  const weak: Skill = skillScores.listening <= skillScores.reading ? 'listening' : 'reading'
  const strong: Skill = weak === 'listening' ? 'reading' : 'listening'
  return Array.from({ length: STUDY_PATH_DAYS }, (_, index) => {
    const day = index + 1
    if (day === STUDY_PATH_DAYS) return { day, focusSkill: weak, tasks: [{ activity: 'mock_exam', skill: null, minutes: MOCK_MINUTES }] }
    const focusSkill = day % 3 === 0 ? strong : weak
    const tasks: StudyPathTask[] = [
      { activity: 'micro_sprint', skill: focusSkill, minutes: MICRO_SPRINT_MINUTES },
      { activity: 'srs_review', skill: null, minutes: SRS_MINUTES },
    ]
    if (day % 2 === 0) tasks.push({ activity: 'mistake_review', skill: focusSkill, minutes: MISTAKE_MINUTES })
    tasks.push({ activity: materialFor(focusSkill), skill: focusSkill, minutes: READING_MATERIAL_MINUTES })
    return { day, focusSkill, tasks }
  })
}

export function buildPlacementReport(responses: readonly PlacementResponse[], scale: PlacementScale | null): PlacementReport {
  const overall = replay(responses, scale)
  const skillScores = Object.fromEntries(
    SKILLS.map((skill) => {
      const ofSkill = responses.filter((response) => response.skill === skill)
      return [skill, ofSkill.length === 0 ? overall.abilityScore : replay(ofSkill, null).abilityScore]
    }),
  ) as Record<Skill, number>
  const bandIndex = overall.estimatedBandIndex
  return {
    abilityScore: overall.abilityScore,
    estimatedLevel: bandIndex === null ? null : (scale?.levelBands[bandIndex]?.level ?? null),
    estimatedBandIndex: bandIndex,
    confidence: overall.confidence,
    answered: responses.length,
    correct: responses.filter((response) => response.correct).length,
    skillScores,
    weakestSkill: skillScores.listening <= skillScores.reading ? 'listening' : 'reading',
    recommendedPath: buildStudyPath(skillScores),
  }
}
