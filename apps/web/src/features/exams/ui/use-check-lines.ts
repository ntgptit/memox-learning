import { issueLines, numberRuns, type ExamIssue } from '@/features/exam-authoring'
import type { MessageId } from '@/l10n/messages'
import { useT } from '@/shared/hooks/use-t'

const SKILL = { listening: 'exam.skill.listening', reading: 'exam.skill.reading', writing: 'exam.skill.writing' } as const

function numbersOf(issues: readonly ExamIssue[]): string {
  const numbers = issues.flatMap((issue) => ('number' in issue ? [issue.number] : []))
  return numberRuns(numbers)
    .map((run) => (run.first === run.last ? String(run.first) : `${run.first}–${run.last}`))
    .join(', ')
}

export interface CheckLine {
  key: string
  text: string
  hash?: string
  targets?: { hash: string; label: string }[]
}

type ReviewTarget = { position: number; label: string }

const SHARED = {
  passage_missing: 'exam.authoring.missingPassage',
  audio_missing: 'exam.authoring.missingAudio',
  example_missing: 'exam.authoring.missingExample',
} as const

export function useCheckLines(issues: readonly ExamIssue[], groups?: readonly ReviewTarget[], current?: number): CheckLine[] {
  const t = useT()
  const lines: CheckLine[] = []
  const shared = new Map<string, CheckLine>()
  for (const line of issueLines(issues)) {
    const first = line.issues[0] as ExamIssue
    const id = `admin.exams.issue.${first.code}` as MessageId
    const group = 'position' in first ? groups?.find((item) => item.position === first.position) : undefined
    const where = group?.label ?? ('position' in first ? t('exam.authoring.where', { position: first.position }) : '')
    if (group && (first.code === 'passage_missing' || first.code === 'audio_missing' || first.code === 'example_missing')) {
      let row = shared.get(first.code)
      if (!row) {
        row = { key: first.code, text: t(SHARED[first.code]), targets: [] }
        shared.set(first.code, row)
        lines.push(row)
      }
      row.targets?.push({ hash: `edit-group-${group.position}`, label: where })
      continue
    }
    const skill = 'skill' in first ? t(SKILL[first.skill]) : ''
    const values: Record<string, string | number> = { where, skill, number: numbersOf(line.issues) }
    if ('expected' in first) Object.assign(values, { expected: first.expected, actual: first.actual })
    if ('name' in first) values.name = first.name
    if ('status' in first) values.status = first.status
    const target = line.issues.find((issue) => 'number' in issue && issue.number === current) ?? first
    const hash = 'number' in target ? `edit-question-${target.number}` : group ? `edit-group-${group.position}` : undefined
    const text = groups && first.code === 'option_missing' ? t('admin.exams.review.blankOptions', values) : t(id, values)
    lines.push({ key: line.key, text, hash })
  }
  return lines
}
