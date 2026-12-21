import { describe, expect, it } from 'vitest'

import { issueLines, issuesOfItem, issueTarget, numberRuns, validExamCode, type ExamIssue } from './exam-builder'

describe('issues', () => {
  it('point at a group, a section or a file', () => {
    expect(issueTarget({ code: 'answer_missing', position: 3, number: 7 })).toEqual({ kind: 'item', position: 3 })
    expect(issueTarget({ code: 'audio_missing', position: 2 })).toEqual({ kind: 'item', position: 2 })
    expect(issueTarget({ code: 'count_mismatch', skill: 'reading', expected: 40, actual: 34 })).toEqual({ kind: 'section', skill: 'reading' })
    expect(issueTarget({ code: 'media_not_published', mediaId: 'm1', name: 'a.mp3' })).toEqual({ kind: 'media', mediaId: 'm1' })
    expect(issueTarget({ code: 'no_items' })).toEqual({ kind: 'none' })
  })

  it('say a section once when both its count and its points are off', () => {
    const lines = issueLines([
      { code: 'count_mismatch', skill: 'reading', expected: 40, actual: 34 },
      { code: 'score_mismatch', skill: 'reading', expected: 100, actual: 86 },
      { code: 'score_mismatch', skill: 'listening', expected: 100, actual: 98 },
    ])
    expect(lines.map((line) => line.issues.map((issue) => `${issue.code}:${'skill' in issue ? issue.skill : ''}`))).toEqual([['count_mismatch:reading'], ['score_mismatch:listening']])
  })

  it('say each kind of thing once: questions lacking the same thing share a line', () => {
    const issues: ExamIssue[] = [
      { code: 'count_mismatch', skill: 'listening', expected: 30, actual: 4 },
      ...[1, 2, 3, 4].map((number) => ({ code: 'answer_missing', position: 1, number }) as const),
      ...[1, 2, 3, 4].map((number) => ({ code: 'option_missing', position: 1, number }) as const),
      { code: 'audio_missing', position: 1 },
    ]
    const lines = issueLines(issues)
    expect(lines).toHaveLength(4)
    expect(lines.map((line) => [line.issues[0]!.code, line.issues.length])).toEqual([['count_mismatch', 1], ['answer_missing', 4], ['option_missing', 4], ['audio_missing', 1]])
  })

  it('keep two groups\' audio issues apart, and every other issue on its own line', () => {
    const lines = issueLines([
      { code: 'audio_missing', position: 1 },
      { code: 'audio_missing', position: 2 },
      { code: 'empty_group', position: 3 },
      { code: 'empty_group', position: 4 },
    ])
    expect(lines).toHaveLength(4)
  })

  it('lead to the first issue of a line, in the order the server gave them', () => {
    const [line] = issueLines([
      { code: 'answer_missing', position: 2, number: 6 },
      { code: 'answer_missing', position: 1, number: 2 },
    ])
    expect(line!.issues.map((issue) => ('number' in issue ? issue.number : 0))).toEqual([6, 2])
  })

  it('of a group include its unpublished file', () => {
    const issues = [{ code: 'media_not_published', mediaId: 'm1', name: 'a.mp3' } as const, { code: 'empty_group', position: 4 } as const]
    expect(issuesOfItem(issues, { position: 2, mediaId: 'm1' })).toHaveLength(1)
    expect(issuesOfItem(issues, { position: 4, mediaId: null })).toEqual([{ code: 'empty_group', position: 4 }])
  })
})

describe('exam code', () => {
  it('takes lower case words joined by dashes', () => {
    expect(validExamCode('mock-1')).toBe(true)
    expect(validExamCode(' Mock-1 ')).toBe(true)
    expect(validExamCode('mock 1')).toBe(false)
    expect(validExamCode('mock--1')).toBe(false)
    expect(validExamCode('a'.repeat(41))).toBe(false)
  })
})

describe('question number runs', () => {
  it('join consecutive numbers and keep the gaps', () => {
    expect(numberRuns([1, 2, 3, 4, 7, 9, 10])).toEqual([{ first: 1, last: 4 }, { first: 7, last: 7 }, { first: 9, last: 10 }])
    expect(numberRuns([4, 2, 3, 2])).toEqual([{ first: 2, last: 4 }])
    expect(numberRuns([])).toEqual([])
  })
})
