import { describe, expect, it } from 'vitest'

import { parseAnswerKey, previewAnswerKey } from './answer-key'
import { blankGroup, blankQuestion, type AuthoringQuestion } from './exam-authoring'

describe('parsing a pasted answer key', () => {
  it('reads "number-answer" pairs separated by spaces, lines and commas', () => {
    expect(parseAnswerKey('1-1 2-3 3-4\n4-2, 5-1').entries).toEqual([
      { number: 1, correct: 1 }, { number: 2, correct: 3 }, { number: 3, correct: 4 }, { number: 4, correct: 2 }, { number: 5, correct: 1 },
    ])
  })

  it('reads dots, brackets, colons, plain spaces and circled digits', () => {
    expect(parseAnswerKey('1.1 2) 3 3: 2 4 4 5 ① 6-② 7③ 8．1').entries.map((entry) => [entry.number, entry.correct])).toEqual([
      [1, 1], [2, 3], [3, 2], [4, 4], [5, 1], [6, 2], [7, 3], [8, 1],
    ])
  })

  it('never reads two digits run together as a pair, and keeps numbers past 9', () => {
    const parsed = parseAnswerKey('12 10-3 15～16 21-4')
    expect(parsed.entries).toEqual([{ number: 10, correct: 3 }, { number: 21, correct: 4 }])
    expect(parsed.unread).toEqual(['12', '15～16'])
  })

  it('lists what it could not read and numbers given twice, the last answer counting', () => {
    const parsed = parseAnswerKey('Đáp án: 1-2 2-x 1-4')
    expect(parsed.entries).toEqual([{ number: 1, correct: 4 }])
    expect(parsed.repeated).toEqual([1])
    expect(parsed.unread).toEqual(['Đáp', 'án:', '2-x'])
  })

  it('reads nothing from an empty text', () => {
    expect(parseAnswerKey('  \n ')).toEqual({ entries: [], unread: [], repeated: [] })
  })
})

describe('previewing an answer key', () => {
  const question = (number: number, overrides: Partial<AuthoringQuestion> = {}): AuthoringQuestion => ({ ...blankQuestion({ optionKind: 'text' }, 3), id: `q${number}`, number, ...overrides })
  const authoring = {
    groups: [{ ...blankGroup('text'), id: 'g1', position: 1, firstNumber: 1, questions: [question(1, { correct: 2 }), question(2), question(3), question(4, { type: 'fill', options: [] }), question(5)] }],
  }

  it('sorts the key into changes, unchanged answers, unknown numbers, positions past the options and fill questions', () => {
    const preview = previewAnswerKey(
      [{ number: 1, correct: 2 }, { number: 2, correct: 4 }, { number: 3, correct: 5 }, { number: 4, correct: 1 }, { number: 9, correct: 1 }],
      authoring,
    )
    expect(preview).toEqual({
      changes: [{ number: 2, from: null, to: 4 }],
      unchanged: 1,
      unknown: [9],
      outOfRange: [{ number: 3, correct: 5, options: 4 }],
      fill: [4],
      stillMissing: [3, 5],
    })
  })
})
