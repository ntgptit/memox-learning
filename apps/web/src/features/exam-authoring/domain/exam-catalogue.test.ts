import { describe, expect, it } from 'vitest'

import { checkExamFormatDraft, checkExamTypeDraft, draftFromFormat, draftFromType, emptyExamFormatDraft, emptyExamTypeDraft, formatCodeOf, type ExamFormat, type ExamType } from './exam-catalogue'

const topik: ExamType = { id: 't1', code: 'topik', name: 'TOPIK', sortOrder: 1, active: true, formatCount: 4 }
const longType: ExamType = { ...topik, id: 't2', code: 'a'.repeat(30) }
const format: ExamFormat = { id: 'f1', typeId: 't1', code: 'topik-ii', levelCode: 'ii', levelName: 'TOPIK II', delivery: 'pbt', name: 'TOPIK II (PBT)', active: true, frameCount: 4, examCount: 2 }

describe('checkExamTypeDraft', () => {
  it('accepts a new type and trims what was typed', () => {
    expect(checkExamTypeDraft({ ...emptyExamTypeDraft(6), code: ' opic ', name: '  OPIc ' })).toEqual({ ok: true, input: { id: null, code: 'opic', name: 'OPIc', sortOrder: 6, active: true } })
  })

  it.each(['JLPT', 'a--b', '-a', 'a'.repeat(33), ''])('refuses the code %j of a new type', (code) => {
    expect(checkExamTypeDraft({ ...emptyExamTypeDraft(1), code, name: 'X' })).toEqual({ ok: false, problems: ['code_invalid'] })
  })

  it('refuses an empty or too long name and an order that is not a whole number above 0', () => {
    expect(checkExamTypeDraft({ ...emptyExamTypeDraft(1), code: 'x', name: 'n'.repeat(81), sortOrder: '0' })).toEqual({ ok: false, problems: ['name_invalid', 'sort_invalid'] })
    expect(checkExamTypeDraft({ ...emptyExamTypeDraft(1), code: 'x', name: ' ', sortOrder: 'x' })).toEqual({ ok: false, problems: ['name_invalid', 'sort_invalid'] })
  })

  it('sends the stored code of a type being edited untouched, without checking it again', () => {
    const draft = { ...draftFromType(topik), code: ' TOPIK ' }
    expect(checkExamTypeDraft(draft)).toEqual({ ok: true, input: { id: 't1', code: 'topik', name: 'TOPIK', sortOrder: 1, active: true } })
  })
})

describe('formatCodeOf', () => {
  it('joins the type code and the level code', () => {
    expect(formatCodeOf('topik', '')).toBe('topik')
    expect(formatCodeOf('topik', 'ii')).toBe('topik-ii')
  })
})

describe('checkExamFormatDraft', () => {
  it('accepts a new format with a level', () => {
    expect(checkExamFormatDraft({ ...emptyExamFormatDraft('t1'), levelCode: 'iii', levelName: ' TOPIK III ', name: 'TOPIK III (PBT)' }, [topik])).toEqual({
      ok: true,
      input: { id: null, typeId: 't1', levelCode: 'iii', levelName: 'TOPIK III', delivery: 'pbt', name: 'TOPIK III (PBT)', active: true },
    })
  })

  it('accepts a new format without a level and sends no level', () => {
    const checked = checkExamFormatDraft({ ...emptyExamFormatDraft('t1'), delivery: 'ibt', name: 'TOPIK (IBT)' }, [topik])
    expect(checked).toMatchObject({ ok: true, input: { levelCode: null, levelName: null, delivery: 'ibt' } })
  })

  it('needs a type, both level fields or neither, a lowercase level code and a name', () => {
    expect(checkExamFormatDraft({ ...emptyExamFormatDraft(''), name: 'X' }, [topik])).toEqual({ ok: false, problems: ['type_required'] })
    expect(checkExamFormatDraft({ ...emptyExamFormatDraft('t1'), levelCode: 'iii', name: 'X' }, [topik])).toEqual({ ok: false, problems: ['level_pair'] })
    expect(checkExamFormatDraft({ ...emptyExamFormatDraft('t1'), levelCode: 'III', levelName: 'X', name: 'X' }, [topik])).toEqual({ ok: false, problems: ['level_code_invalid'] })
    expect(checkExamFormatDraft({ ...emptyExamFormatDraft('t1'), levelCode: 'iii', levelName: 'n'.repeat(41), name: '' }, [topik])).toEqual({ ok: false, problems: ['level_name_invalid', 'name_invalid'] })
  })

  it('refuses a level whose code made with the type would pass 32 characters', () => {
    expect(checkExamFormatDraft({ ...emptyExamFormatDraft('t2'), levelCode: 'iii', levelName: 'III', name: 'X' }, [topik, longType])).toEqual({ ok: false, problems: ['code_too_long'] })
  })

  it('keeps the fixed fields of a format being edited and checks only what can change', () => {
    const draft = { ...draftFromFormat(format), levelCode: 'zz', delivery: 'ibt' as const, name: ' TOPIK 2 ', active: false }
    expect(checkExamFormatDraft(draft, [topik])).toEqual({
      ok: true,
      input: { id: 'f1', typeId: 't1', levelCode: 'ii', levelName: 'TOPIK II', delivery: 'pbt', name: 'TOPIK 2', active: false },
    })
  })
})
