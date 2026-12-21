import { describe, expect, it } from 'vitest'

import { checkExamFrameDraft, draftFromFrame, emptyExamFrameDraft, parsePoints, replacedFrame, type ExamFrame, type ExamFrameDraft } from './exam-frame'

const frame: ExamFrame = {
  id: 'b1',
  formatId: 'f1',
  formatCode: 'topik-ii',
  formatName: 'TOPIK II (PBT)',
  delivery: 'pbt',
  typeName: 'TOPIK',
  levelName: 'TOPIK II',
  version: 2,
  status: 'active',
  edition: '83–',
  effectiveFrom: '2026-11-20',
  regulationNote: '',
  skill: 'reading',
  questionCount: 4,
  durationSeconds: 600,
  maxScore: 8,
  firstNumber: 1,
  points: [2, 2, 2, 2],
  bands: [
    { level: 0, minTotal: 0 },
    { level: 3, minTotal: 4 },
  ],
  sectionId: 's1',
  groupCount: 2,
  consistent: true,
  examCount: 3,
  publishedCount: 1,
}

const valid = (): ExamFrameDraft => ({ ...emptyExamFrameDraft('f1'), questionCount: '4', minutes: '10', maxScore: '8', bands: [{ level: '0', minTotal: '0' }, { level: '1', minTotal: '4' }] })

describe('parsePoints', () => {
  it('reads whole numbers split by commas or spaces, and nothing as no points per question', () => {
    expect(parsePoints('2, 2 3')).toEqual([2, 2, 3])
    expect(parsePoints('  ')).toBeNull()
    expect(parsePoints('2,x')).toBe('invalid')
    expect(parsePoints('2,0')).toBe('invalid')
  })
})

describe('checkExamFrameDraft', () => {
  it('turns a valid sheet into what the server takes, minutes into seconds', () => {
    expect(checkExamFrameDraft({ ...valid(), edition: ' 83– ', effectiveFrom: '2027-01-01', points: '2 2 2 2' })).toEqual({
      ok: true,
      input: {
        formatId: 'f1',
        skill: 'reading',
        edition: '83–',
        effectiveFrom: '2027-01-01',
        regulationNote: '',
        questionCount: 4,
        durationSeconds: 600,
        maxScore: 8,
        firstNumber: 1,
        points: [2, 2, 2, 2],
        bands: [
          { level: 0, minTotal: 0 },
          { level: 1, minTotal: 4 },
        ],
      },
    })
  })

  it('needs a format, whole numbers within the table limits, and a date or nothing', () => {
    const checked = checkExamFrameDraft({ ...valid(), formatId: '', questionCount: '0', minutes: '1.5', maxScore: '10001', firstNumber: 'x', effectiveFrom: '1/1/2027', edition: 'e'.repeat(41), regulationNote: 'n'.repeat(501) })
    expect(checked).toEqual({ ok: false, problems: ['format_required', 'edition_invalid', 'note_invalid', 'date_invalid', 'count_invalid', 'minutes_invalid', 'score_invalid', 'first_invalid'] })
  })

  it('checks the points per question against the count and the score', () => {
    expect(checkExamFrameDraft({ ...valid(), points: '2 x' })).toEqual({ ok: false, problems: ['points_invalid'] })
    expect(checkExamFrameDraft({ ...valid(), points: '2 2 2' })).toEqual({ ok: false, problems: ['points_count'] })
    expect(checkExamFrameDraft({ ...valid(), points: '2 2 2 3' })).toEqual({ ok: false, problems: ['points_sum'] })
  })

  it('checks the scale: at least one band, from 0, each level above needs more, none over the score', () => {
    expect(checkExamFrameDraft({ ...valid(), bands: [] })).toEqual({ ok: false, problems: ['bands_empty'] })
    expect(checkExamFrameDraft({ ...valid(), bands: [{ level: 'a', minTotal: '0' }] })).toEqual({ ok: false, problems: ['band_invalid'] })
    expect(checkExamFrameDraft({ ...valid(), bands: [{ level: '1', minTotal: '2' }] })).toEqual({ ok: false, problems: ['bands_start'] })
    expect(checkExamFrameDraft({ ...valid(), bands: [{ level: '0', minTotal: '0' }, { level: '2', minTotal: '3' }, { level: '1', minTotal: '5' }] })).toEqual({ ok: false, problems: ['bands_order'] })
    expect(checkExamFrameDraft({ ...valid(), bands: [{ level: '0', minTotal: '0' }, { level: '0', minTotal: '5' }] })).toEqual({ ok: false, problems: ['bands_order'] })
    expect(checkExamFrameDraft({ ...valid(), bands: [{ level: '0', minTotal: '0' }, { level: '1', minTotal: '9' }] })).toEqual({ ok: false, problems: ['bands_over'] })
  })
})

describe('draftFromFrame', () => {
  it('fills the sheet from a frame and gives it back unchanged', () => {
    const draft = draftFromFrame(frame)
    expect(draft).toMatchObject({ id: 'b1', status: 'active', minutes: '10', points: '2 2 2 2', edition: '83–' })
    expect(checkExamFrameDraft(draft)).toMatchObject({ ok: true, input: { durationSeconds: 600, points: [2, 2, 2, 2], bands: frame.bands } })
  })
})

describe('replacedFrame', () => {
  it('names the active frame of the same format, skill and edition that a draft would replace', () => {
    const draft = { ...frame, id: 'b2', status: 'draft' as const }
    const other = { ...frame, id: 'b3', edition: '35–64' }
    expect(replacedFrame([frame, draft, other], draft)?.id).toBe('b1')
    expect(replacedFrame([draft, other], draft)).toBeUndefined()
  })
})
