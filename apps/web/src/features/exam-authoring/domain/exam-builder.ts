import type { Skill } from './exam-structure'

export type ExamStatus = 'draft' | 'published'

export type ExamIssue =
  | { code: 'blueprint_not_active'; status: string }
  | { code: 'writing_section' }
  | { code: 'no_items' }
  | { code: 'skill_not_in_blueprint'; position: number; skill: Skill }
  | { code: 'out_of_order'; position: number; skill: Skill }
  | { code: 'empty_group'; position: number }
  | { code: 'unknown_licence'; position: number }
  | { code: 'count_mismatch'; skill: Skill; expected: number; actual: number }
  | { code: 'score_mismatch'; skill: Skill; expected: number; actual: number }
  | { code: 'media_not_published'; mediaId: string; name: string }
  | { code: PerQuestionCode; position: number; number: number }
  | { code: 'audio_missing' | 'passage_missing' | 'example_missing'; position: number }

export type PerQuestionCode = 'answer_missing' | 'option_image_missing' | 'option_missing' | 'prompt_missing' | 'question_image_missing' | 'question_audio_missing'

export interface ExamSection {
  skill: Skill
  position: number
  questionCount: number
  maxScore: number
  durationSeconds: number
  actualCount: number
  actualScore: number
}

export interface ExamItem {
  position: number
  groupId: string
  skill: Skill
  kind: 'passage' | 'audio' | 'none'
  excerpt: string
  mediaId: string | null
  questionCount: number
  score: number
  retired: number
}

export interface ExamCheck {
  ready: boolean
  issues: readonly ExamIssue[]
  sections: readonly ExamSection[]
  items: readonly ExamItem[]
  totalSeconds: number
}

export type IssueTarget = { kind: 'item'; position: number } | { kind: 'section'; skill: Skill } | { kind: 'media'; mediaId: string } | { kind: 'none' }

export function issueTarget(issue: ExamIssue): IssueTarget {
  switch (issue.code) {
    case 'skill_not_in_blueprint':
    case 'out_of_order':
    case 'empty_group':
    case 'unknown_licence':
    case 'answer_missing':
    case 'option_image_missing':
    case 'option_missing':
    case 'prompt_missing':
    case 'question_image_missing':
    case 'question_audio_missing':
    case 'passage_missing':
    case 'example_missing':
    case 'audio_missing':
      return { kind: 'item', position: issue.position }
    case 'count_mismatch':
    case 'score_mismatch':
      return { kind: 'section', skill: issue.skill }
    case 'media_not_published':
      return { kind: 'media', mediaId: issue.mediaId }
    default:
      return { kind: 'none' }
  }
}

export interface IssueLine {
  key: string
  issues: readonly ExamIssue[]
}

const PER_QUESTION: ReadonlySet<ExamIssue['code']> = new Set(['answer_missing', 'option_missing', 'option_image_missing', 'prompt_missing', 'question_image_missing', 'question_audio_missing'])

export function issueLines(issues: readonly ExamIssue[]): IssueLine[] {
  const lines = new Map<string, ExamIssue[]>()
  issues
    .filter((issue) => !(issue.code === 'score_mismatch' && issues.some((other) => other.code === 'count_mismatch' && other.skill === issue.skill)))
    .forEach((issue, index) => {
      const key = PER_QUESTION.has(issue.code) ? issue.code : `${issue.code}:${index}`
      lines.set(key, [...(lines.get(key) ?? []), issue])
    })
  return [...lines].map(([key, group]) => ({ key, issues: group }))
}

export function numberRuns(numbers: readonly number[]): { first: number; last: number }[] {
  const runs: { first: number; last: number }[] = []
  for (const number of [...new Set(numbers)].sort((a, b) => a - b)) {
    const run = runs.at(-1)
    if (run !== undefined && number === run.last + 1) run.last = number
    else runs.push({ first: number, last: number })
  }
  return runs
}

export function issuesOfItem(issues: readonly ExamIssue[], item: Pick<ExamItem, 'position' | 'mediaId'>): ExamIssue[] {
  return issues.filter((issue) => {
    const target = issueTarget(issue)
    return (target.kind === 'item' && target.position === item.position) || (target.kind === 'media' && target.mediaId === item.mediaId)
  })
}

export function validExamCode(code: string): boolean {
  return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(code.trim().toLowerCase()) && code.trim().length <= 40
}
