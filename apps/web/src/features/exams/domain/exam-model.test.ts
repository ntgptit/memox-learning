import { describe, expect, it } from 'vitest'

import { adjacentStepIndex, autoAdvanceIndex, modeOfKind, questionSteps, stepAudio, visibleStepIndices, type ExamGroup, type ExamQuestion, type MediaRef } from './exam-model'

const audio = (id: string): MediaRef => ({ id, kind: 'audio' })
const question = (media: MediaRef | null) => ({ ref: 'q1', number: 1, media }) as unknown as ExamQuestion
const group = (media: MediaRef | null, audioStartMs: number | null = null) => ({ ref: 'g1', media, audioStartMs }) as unknown as ExamGroup

describe('stepAudio', () => {
  it('plays the question\'s own file when the exam brings a file per question', () => {
    expect(stepAudio({ question: question(audio('q')), group: group(audio('g')) })).toEqual({ media: audio('q'), startSeconds: undefined })
  })

  it('plays the group\'s file from where the group starts, else', () => {
    expect(stepAudio({ question: question(null), group: group(audio('g'), 65000) })).toEqual({ media: audio('g'), startSeconds: 65 })
    expect(stepAudio({ question: question(null), group: group(audio('g')) })).toEqual({ media: audio('g'), startSeconds: undefined })
  })

  it('has none for a picture or nothing', () => {
    expect(stepAudio({ question: question({ id: 'p', kind: 'image' }), group: group(null) })).toBeNull()
    expect(stepAudio({ question: question(null), group: group(null) })).toBeNull()
  })
})

describe('exam kind (TPK-KIND-01, 02)', () => {
  it('gives each kind its one mode', () => {
    expect(modeOfKind('test')).toBe('mock')
    expect(modeOfKind('practice')).toBe('practice')
  })
})

describe('showTogether group navigation', () => {
  const mkGroup = (ref: string, numbers: number[], showTogether: boolean) =>
    ({
      ref,
      showTogether,
      questions: numbers.map((number) => ({ ref: `q${number}`, number, media: null })),
    }) as unknown as ExamGroup

  const steps = questionSteps([mkGroup('g1', [1, 2], false), mkGroup('g2', [21, 22], true), mkGroup('g3', [23, 24], true)])

  it('shows a single step when showTogether is false and the whole group when true', () => {
    expect(visibleStepIndices(steps, 0)).toEqual([0])
    expect(visibleStepIndices(steps, 1)).toEqual([1])
    expect(visibleStepIndices(steps, 2)).toEqual([2, 3])
    expect(visibleStepIndices(steps, 3)).toEqual([2, 3])
  })

  it('steps across paired groups rather than inside the same visible pair', () => {
    expect(adjacentStepIndex(steps, 0, 1)).toBe(1)
    expect(adjacentStepIndex(steps, 1, 1)).toBe(2)
    expect(adjacentStepIndex(steps, 2, 1)).toBe(4)
    expect(adjacentStepIndex(steps, 3, 1)).toBe(4)
    expect(adjacentStepIndex(steps, 4, -1)).toBe(2)
    expect(adjacentStepIndex(steps, 2, -1)).toBe(1)
    expect(adjacentStepIndex(steps, 4, 1)).toBeNull()
  })

  it('stays in a group shown together until every question of it is answered (TPK-CLI-65)', () => {
    const none = () => false
    expect(autoAdvanceIndex(steps, 0, none, false)).toBe(1)
    expect(autoAdvanceIndex(steps, 2, none, false)).toBe(3)
    expect(autoAdvanceIndex(steps, 3, none, false)).toBe(2)
    expect(autoAdvanceIndex(steps, 3, (index) => index === 2, false)).toBe(4)
    expect(autoAdvanceIndex(steps, 2, (index) => index === 3, false)).toBe(4)
  })

  it('leaves the group on a changed answer only from its last question', () => {
    const all = () => true
    expect(autoAdvanceIndex(steps, 2, all, true)).toBeNull()
    expect(autoAdvanceIndex(steps, 3, all, true)).toBe(4)
    expect(autoAdvanceIndex(steps, 0, all, true)).toBe(1)
    expect(autoAdvanceIndex(steps, 4, all, false)).toBeNull()
  })
})
