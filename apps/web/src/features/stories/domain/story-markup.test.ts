import { describe, expect, it } from 'vitest'

import { TEXT_FORMAT, stateToLines } from '@/shared/lib/rich-text-state'

import { markupToState, parseMarkup, stateToMarkup, toMarkup } from './story-markup'

describe('parseMarkup', () => {
  it('reads bold and italic runs', () => {
    expect(parseMarkup('a **bold** and *it*')).toEqual({
      text: 'a bold and it',
      marks: [
        { type: 'bold', start: 2, length: 4 },
        { type: 'italic', start: 11, length: 2 },
      ],
    })
  })

  it('reads both styles at once and an escaped star', () => {
    expect(parseMarkup('***x*** 2\\*3')).toEqual({
      text: 'x 2*3',
      marks: [
        { type: 'bold', start: 0, length: 1 },
        { type: 'italic', start: 0, length: 1 },
      ],
    })
  })

  it('runs an open style to the end and drops empty ones', () => {
    expect(parseMarkup('**** a *b')).toEqual({ text: ' a b', marks: [{ type: 'italic', start: 3, length: 1 }] })
  })
})

describe('toMarkup', () => {
  it('writes marks back so they parse to the same text and styles', () => {
    const text = 'one two* three'
    const marks = [
      { type: 'bold' as const, start: 0, length: 7 },
      { type: 'italic' as const, start: 4, length: 6 },
    ]
    const markup = toMarkup(text, marks)
    expect(markup).toBe('**one *two**\\* t*hree')
    const back = parseMarkup(markup)
    expect(back.text).toBe(text)
    expect(toMarkup(back.text, back.marks)).toBe(markup)
  })

  it('leaves plain text as it is', () => {
    expect(toMarkup('plain', [])).toBe('plain')
  })
})

describe('markup and the editor state', () => {
  const markups = ['', '평범한 글', '**굵게** 그리고 *기울임*', '***둘 다*** 와 \\*별표\\*', '첫 줄\n\n**둘째 줄\n셋째 줄** 끝']

  it.each(markups)('turn %j into the editor state and back', (markup) => {
    expect(stateToMarkup(markupToState(markup))).toBe(markup)
  })

  it('draw bold and italic as formats of runs, a paragraph per line', () => {
    expect(stateToLines(markupToState('가 **나** *다*\n라'))).toEqual([
      [{ text: '가 ', format: 0 }, { text: '나', format: TEXT_FORMAT.bold }, { text: ' ', format: 0 }, { text: '다', format: TEXT_FORMAT.italic }],
      [{ text: '라', format: 0 }],
    ])
  })

  it('keep the plain text and marks the server stores', () => {
    const markup = stateToMarkup(markupToState('**가**나'))
    expect(parseMarkup(markup)).toEqual({ text: '가나', marks: [{ type: 'bold', start: 0, length: 1 }] })
  })

  it('drop the underline an editor cannot store, and write a star in the text as an escaped star', () => {
    const state = markupToState('a')
    state.root.children![0]!.children![0]!.format = TEXT_FORMAT.underline
    state.root.children![0]!.children![0]!.text = '*x*'
    expect(stateToMarkup(state)).toBe('\\*x\\*')
  })
})
