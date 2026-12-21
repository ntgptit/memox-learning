import { describe, expect, it } from 'vitest'

import type { ManagedTemplate } from './exam-templates'
import { checkSectionRows, moveRow, newSectionRow, rangesOf, removedGroups, rowsFromTemplates, type SectionGroupRow } from './section-templates'

const template = (id: string, label: string, count: number, usedBy: number): ManagedTemplate => ({
  id,
  label,
  firstQuestion: 1,
  questionCount: count,
  instruction: '',
  hasPassage: false,
  hasPassageImage: false,
  hasTranscript: false,
  questionContent: 'text',
  optionKind: 'text',
  optionColumns: 4,
  promptMode: 'shown',
  skill: 'reading',
  usedBy,
  consistent: true,
})

const rows = (): SectionGroupRow[] => rowsFromTemplates([template('t1', '1~2', 2, 3), template('t2', '3~6', 4, 0)])

describe('rangesOf', () => {
  it('lays the groups out from question 1 in their order', () => {
    expect(rangesOf(rows())).toEqual([
      { first: 1, last: 2 },
      { first: 3, last: 6 },
    ])
    expect(rangesOf([...rows(), { ...newSectionRow('n'), questionCount: 'x' }]).at(-1)).toEqual({ first: 7, last: 6 })
  })
})

describe('checkSectionRows', () => {
  it('sends the rows in order, new ones without an id', () => {
    expect(checkSectionRows([...rows(), { ...newSectionRow('n'), label: ' 7~8 ', questionCount: '2' }], 8)).toEqual({
      ok: true,
      groups: [
        { id: 't1', label: '1~2', questionCount: 2, hasPassage: false, questionContent: 'text' },
        { id: 't2', label: '3~6', questionCount: 4, hasPassage: false, questionContent: 'text' },
        { id: null, label: '7~8', questionCount: 2, hasPassage: false, questionContent: 'text' },
      ],
    })
  })

  it('says the total when the groups do not add up to the section', () => {
    expect(checkSectionRows(rows(), 8)).toEqual({ ok: false, problems: [{ index: -1, code: 'total_mismatch' }], total: 6 })
  })

  it('flags an empty, long or repeated label, a wrong count, and an empty list', () => {
    const [first, second] = rows() as [SectionGroupRow, SectionGroupRow]
    expect(checkSectionRows([{ ...first, label: ' ' }, { ...second, label: 'x'.repeat(41) }], 6)).toMatchObject({ problems: [{ index: 0, code: 'label_invalid' }, { index: 1, code: 'label_invalid' }] })
    expect(checkSectionRows([first, { ...second, label: '1~2' }], 6)).toMatchObject({ problems: [{ index: 1, code: 'label_taken' }] })
    expect(checkSectionRows([first, { ...second, questionCount: '0' }], 2)).toMatchObject({ problems: [{ index: 1, code: 'count_invalid' }] })
    expect(checkSectionRows([], 6)).toMatchObject({ problems: [{ index: -1, code: 'total_mismatch' }] })
  })

  it('asks for a new name when a group an exam uses changes its count or flags (Q26)', () => {
    const [first, second] = rows() as [SectionGroupRow, SectionGroupRow]
    expect(checkSectionRows([{ ...first, questionCount: '3' }, { ...second, questionCount: '3' }], 6)).toMatchObject({ problems: [{ index: 0, code: 'rename_needed' }] })
    expect(checkSectionRows([{ ...first, hasPassage: true, label: '1~2 mới' }, second], 6)).toMatchObject({ ok: true })
    expect(checkSectionRows([first, { ...second, questionContent: 'image' }], 6)).toMatchObject({ ok: true })
  })
})

describe('moveRow', () => {
  it('moves a row up or down and stays inside the list', () => {
    expect(moveRow(rows(), 1, -1).map((row) => row.id)).toEqual(['t2', 't1'])
    expect(moveRow(rows(), 0, -1).map((row) => row.id)).toEqual(['t1', 't2'])
  })
})

describe('removedGroups', () => {
  it('names the saved groups the rows no longer hold', () => {
    const templates = [template('t1', '1~2', 2, 3), template('t2', '3~6', 4, 0)]
    expect(removedGroups(templates, rowsFromTemplates(templates))).toEqual([])
    expect(removedGroups(templates, [...rowsFromTemplates(templates).slice(0, 1), newSectionRow('n')])).toEqual(['3~6'])
  })
})
