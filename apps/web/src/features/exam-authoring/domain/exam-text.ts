import type { useT } from '@/shared/hooks/use-t'

import { groupAnchor, groupRange, type AuthoringGroup, type ExamAuthoring } from './exam-authoring'
import { issueTarget, numberRuns, type ExamIssue, type IssueLine } from './exam-builder'

type T = ReturnType<typeof useT>
export const PROGRESS_ID = 'exam-progress'

export function rangeOf(t: T, group: AuthoringGroup): string {
  const { first, last } = groupRange(group)
  if (last === null) return t('admin.exams.author.range.empty', { first })
  return first === last ? t('admin.exams.author.range.one', { first }) : t('admin.exams.author.range.many', { first, last })
}

export function refOf(t: T, group: AuthoringGroup): string {
  const { first, last } = groupRange(group)
  if (last === null) return t('admin.exams.author.groupRef.empty', { first })
  return first === last ? t('admin.exams.author.groupRef.one', { first }) : t('admin.exams.author.groupRef.many', { first, last })
}

export function issueText(t: T, issue: ExamIssue, groups: readonly AuthoringGroup[]): string {
  const where = (position: number) => {
    const group = groups.find((candidate) => candidate.position === position)
    return group === undefined ? t('admin.exams.builder.groupAt', { position }) : rangeOf(t, group)
  }
  const skill = (value: string) => t(`admin.exams.skills.${value as 'listening'}`)
  switch (issue.code) {
    case 'skill_not_in_blueprint':
    case 'out_of_order':
    case 'empty_group':
    case 'unknown_licence':
    case 'audio_missing':
    case 'passage_missing':
    case 'example_missing':
      return t(`admin.exams.issue.${issue.code}`, { where: where(issue.position) })
    case 'answer_missing':
    case 'option_image_missing':
    case 'option_missing':
    case 'prompt_missing':
    case 'question_image_missing':
    case 'question_audio_missing':
      return t(`admin.exams.issue.${issue.code}`, { number: issue.number })
    case 'count_mismatch':
      return issue.actual < issue.expected
        ? t('admin.exams.issue.count_short', { skill: skill(issue.skill), first: issue.actual + 1, last: issue.expected })
        : t('admin.exams.issue.count_mismatch', { skill: skill(issue.skill), expected: issue.expected, actual: issue.actual })
    case 'score_mismatch':
      return t('admin.exams.issue.score_mismatch', { skill: skill(issue.skill), expected: issue.expected, actual: issue.actual })
    case 'media_not_published':
      return t('admin.exams.issue.media_not_published', { name: issue.name })
    case 'blueprint_not_active':
    case 'writing_section':
    case 'no_items':
      return t(`admin.exams.issue.${issue.code}`)
  }
}

export function lineText(t: T, line: IssueLine, groups: readonly AuthoringGroup[]): string {
  const [first] = line.issues
  if (first === undefined) return ''
  if (first.code === 'answer_missing' || first.code === 'option_missing' || first.code === 'option_image_missing' || first.code === 'prompt_missing' || first.code === 'question_image_missing' || first.code === 'question_audio_missing') {
    const numbers = numberRuns(line.issues.flatMap((issue) => ('number' in issue ? [issue.number] : [])))
      .map((run) => (run.first === run.last ? String(run.first) : `${run.first}–${run.last}`))
      .join(', ')
    return t(`admin.exams.line.${first.code}`, { numbers })
  }
  return issueText(t, first, groups)
}

export function cardIssueText(t: T, issue: ExamIssue): string | null {
  switch (issue.code) {
    case 'audio_missing':
    case 'empty_group':
    case 'unknown_licence':
      return t(`admin.exams.author.card.${issue.code}`)
    default:
      return null
  }
}

export function jumpTo(issue: ExamIssue, authoring: ExamAuthoring) {
  const target = issueTarget(issue)
  const position =
    target.kind === 'item'
      ? target.position
      : target.kind === 'media'
        ? authoring.groups.find((group) => group.media?.id === target.mediaId || group.questions.some((question) => question.media?.id === target.mediaId || question.options.some((option) => option.media?.id === target.mediaId)))?.position
        : undefined
  const id = target.kind === 'section' ? PROGRESS_ID : position === undefined ? null : groupAnchor(position)
  const element = id === null ? null : document.getElementById(id)
  if (element === null) return
  element.scrollIntoView({ behavior: 'smooth', block: 'center' })
  element.focus({ preventScroll: true })
}

