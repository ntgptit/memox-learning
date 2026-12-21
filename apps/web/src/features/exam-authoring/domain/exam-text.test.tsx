import { expect, it, vi } from 'vitest'
import { groupAnchor, type AuthoringGroup, type ExamAuthoring } from './exam-authoring'
import type { ExamIssue, PerQuestionCode } from './exam-builder'
import { cardIssueText, issueText, jumpTo, lineText, PROGRESS_ID, rangeOf, refOf } from './exam-text'

const t = (id: string, values?: Record<string, string | number>) => [id, ...Object.values(values ?? {})].join(' ')
const group = (numbers: number[]) => ({
  position: 2, firstNumber: 3, media: { id: 'group' },
  questions: numbers.map(number => ({ number, media: { id: 'stem' }, options: [{ media: { id: 'choice' } }] })),
}) as unknown as AuthoringGroup

it.each([['empty', [], '3'], ['one', [3], '3'], ['many', [3, 4], '3 4']] as const)('labels %s groups', (kind, numbers, label) => {
  expect(rangeOf(t, group([...numbers]))).toBe('admin.exams.author.range.' + kind + ' ' + label)
  expect(refOf(t, group([...numbers]))).toBe('admin.exams.author.groupRef.' + kind + ' ' + label)
})

const codes: PerQuestionCode[] = ['answer_missing', 'option_missing', 'option_image_missing', 'prompt_missing', 'question_image_missing', 'question_audio_missing']
it.each(codes)('groups consecutive question numbers for %s', code => {
  const issues = [2, 3, 5].map(number => ({ code, number, position: 2 }))
  expect(issueText(t, issues[0]!, [])).toBe('admin.exams.issue.' + code + ' 2')
  expect(lineText(t, { key: code, issues }, [])).toBe('admin.exams.line.' + code + ' 2–3, 5')
})

it('distinguishes group, section, media and global validation messages', () => {
  const issues: ExamIssue[] = [
    { code: 'skill_not_in_blueprint', position: 2, skill: 'reading' }, { code: 'out_of_order', position: 2, skill: 'reading' },
    { code: 'empty_group', position: 2 }, { code: 'unknown_licence', position: 2 }, { code: 'audio_missing', position: 2 },
    { code: 'passage_missing', position: 2 }, { code: 'example_missing', position: 2 },
    { code: 'no_items' }, { code: 'writing_section' }, { code: 'blueprint_not_active', status: 'draft' },
    { code: 'media_not_published', mediaId: 'm', name: 'clip' },
    { code: 'count_mismatch', skill: 'reading', expected: 3, actual: 4 }, { code: 'score_mismatch', skill: 'reading', expected: 3, actual: 4 },
  ]
  for (const issue of issues) {
    const line = { key: issue.code, issues: [issue] }
    expect(lineText(t, line, [])).toContain('admin.exams.issue.' + issue.code)
    if ('position' in issue) expect(issueText(t, issue, [group([3])])).toContain('range.one 3')
    expect(cardIssueText(t, issue)).toBe(['empty_group', 'audio_missing', 'unknown_licence'].includes(issue.code) ? 'admin.exams.author.card.' + issue.code : null)
  }
  expect(lineText(t, { key: '', issues: [] }, [])).toBe('')
  expect(issueText(t, { code: 'count_mismatch', skill: 'reading', expected: 4, actual: 1 }, [])).toContain('count_short admin.exams.skills.reading 2 4')
})

it('focuses the owning group for nested media and the progress summary for section errors', () => {
  const exam = { groups: [group([3])] } as unknown as ExamAuthoring
  const target = document.createElement('button')
  target.scrollIntoView = vi.fn()
  document.body.append(target)
  try {
    target.id = groupAnchor(2)
    for (const mediaId of ['group', 'stem', 'choice', 'missing']) jumpTo({ code: 'media_not_published', mediaId, name: '' }, exam)
    jumpTo({ code: 'no_items' }, exam)
    jumpTo({ code: 'empty_group', position: 2 }, exam)
    expect(target.scrollIntoView).toHaveBeenCalledTimes(4)
    target.id = PROGRESS_ID
    jumpTo({ code: 'score_mismatch', skill: 'reading', expected: 3, actual: 1 }, exam)
    expect(target.scrollIntoView).toHaveBeenCalledTimes(5)
    expect(document.activeElement).toBe(target)
  } finally {
    target.remove()
  }
})
