import type { AudioMode, AuthoringSkill } from './exam-authoring'
import { numbersInName } from './image-match'

export interface TemplateFrame {
  blueprintId: string
  edition: string | null
  typeCode: string
  typeName: string
  levelCode: string
  levelName: string
  delivery: string
  skill: AuthoringSkill
  questionCount: number
  durationSeconds: number
  maxScore: number
  groupCount: number
  status?: 'draft' | 'active'
  version?: number
  sectionId?: string | null
}

export interface TemplateGroupInfo {
  id: string
  label: string
  firstQuestion: number
  questionCount: number
}

export interface ManagedTemplate extends TemplateGroupInfo {
  instruction: string
  hasPassage: boolean
  hasPassageImage: boolean
  hasTranscript: boolean
  questionContent: 'text' | 'image'
  optionKind: 'text' | 'image' | 'image_text'
  optionColumns: 1 | 2 | 4
  promptMode: 'shown' | 'hidden'
  skill: AuthoringSkill
  usedBy: number
  consistent: boolean
}

export interface TemplateStructure {
  label: string
  questionCount: number
  hasPassage: boolean
  questionContent: 'text' | 'image'
}

export function levelsOf(frames: readonly TemplateFrame[]): { code: string; name: string }[] {
  const seen = new Map<string, string>()
  for (const frame of frames) if (!seen.has(frame.levelCode)) seen.set(frame.levelCode, frame.levelName)
  return [...seen].map(([code, name]) => ({ code, name }))
}

export function skillsOf(frames: readonly TemplateFrame[], levelCode: string): AuthoringSkill[] {
  return [...new Set(frames.filter((frame) => frame.levelCode === levelCode).map((frame) => frame.skill))]
}

export function editionsOf(frames: readonly TemplateFrame[], levelCode: string, skill: AuthoringSkill): string[] {
  const editions = frames.filter((frame) => frame.levelCode === levelCode && frame.skill === skill && frame.edition !== null).map((frame) => frame.edition as string)
  return editions.length > 1 ? editions : []
}

export function frameFor(frames: readonly TemplateFrame[], levelCode: string, skill: AuthoringSkill, edition: string | null = null): TemplateFrame | undefined {
  const ofLevel = frames.filter((frame) => frame.levelCode === levelCode)
  const ofSkill = ofLevel.filter((frame) => frame.skill === skill)
  return ofSkill.find((frame) => frame.edition === edition) ?? ofSkill[0] ?? ofLevel[0]
}

export function audioModeFor(skill: AuthoringSkill, fileCount: number): AudioMode | null {
  if (skill !== 'listening') return null
  return fileCount > 1 ? 'per_group' : 'single'
}

export type AudioMatch = Readonly<Record<string, number>>

export function withoutFile(match: AudioMatch, index: number): AudioMatch {
  return Object.fromEntries(Object.entries(match).filter(([, at]) => at !== index).map(([label, at]) => [label, at > index ? at - 1 : at]))
}

export function unmatched(labels: readonly string[], match: AudioMatch, fileCount: number): string[] {
  return fileCount > 1 ? labels.filter((label) => match[label] === undefined) : []
}

export function structureChanged(template: ManagedTemplate, next: TemplateStructure): boolean {
  return next.questionCount !== template.questionCount || next.hasPassage !== template.hasPassage || next.questionContent !== template.questionContent
}

export function nameForNewTemplate(name: string, taken: readonly string[]): string | null {
  const trimmed = name.trim()
  if (trimmed === '' || trimmed.length > 40) return null
  return taken.some((label) => label.toLowerCase() === trimmed.toLowerCase()) ? null : trimmed
}

export function matchFilesByFirstQuestion(groups: readonly TemplateGroupInfo[], match: AudioMatch, names: readonly string[], from: number): AudioMatch {
  const next: Record<string, number> = { ...match }
  names.forEach((name, offset) => {
    const [first] = numbersInName(name)
    const group = first === undefined ? undefined : groups.find((one) => one.firstQuestion === first && next[one.label] === undefined)
    if (group !== undefined) next[group.label] = from + offset
  })
  return next
}
