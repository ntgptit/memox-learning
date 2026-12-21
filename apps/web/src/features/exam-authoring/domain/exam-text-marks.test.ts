import { describe, expect, it } from 'vitest'

import { parseExamText } from '@/shared/lib/exam-text'

import { TEXT_FORMAT, type EditorState } from '@/shared/lib/rich-text-state'

import { PART_MARKS, PLACE_MARKS, WRITE_LINE, examTextToState, nextMark, stateToExamText } from './exam-text-marks'

const UNDERLINE_FORMAT = TEXT_FORMAT.underline

const underlined = (text: string) => ({ type: 'text', text, format: UNDERLINE_FORMAT })
const plain = (text: string) => ({ type: 'text', text, format: 0 })
const paragraph = (...children: object[]) => ({ type: 'paragraph', children })
const stateOf = (...blocks: object[]) => ({ root: { type: 'root', children: blocks } }) as EditorState

describe('exam text and the editor state', () => {
  it('turn a line with an underline into a paragraph of runs and back', () => {
    const text = '지금 출발하지 않으면 약속 시간에 __늦을지도 모른다__.'
    const state = examTextToState(text)
    expect(state.root.children?.[0]?.children?.map(({ text: run, format }) => ({ text: run, format }))).toEqual([
      { text: '지금 출발하지 않으면 약속 시간에 ', format: 0 },
      { text: '늦을지도 모른다', format: UNDERLINE_FORMAT },
      { text: '.', format: 0 },
    ])
    expect(stateToExamText(state)).toBe(text)
  })

  it('keep the lines, empty ones too, as paragraphs', () => {
    const text = '（가）첫째\n\n（나）둘째'
    expect(examTextToState(text).root.children).toHaveLength(3)
    expect(stateToExamText(examTextToState(text))).toBe(text)
    expect(stateToExamText(examTextToState(''))).toBe('')
  })

  it('keep a line to write on and the marks as plain text', () => {
    const text = `나 : ${WRITE_LINE} ( ㉠ ) 이사를 (      ) 일 년이 됐다.`
    expect(stateToExamText(examTextToState(text))).toBe(text)
  })

  it('write what the editor underlined so the exam screen underlines it', () => {
    const typed = stateOf(paragraph(plain('도로는 '), underlined('아스팔트로'), plain(' 덮여 있다.')))
    expect(parseExamText(stateToExamText(typed))).toEqual([
      { text: '도로는 ', underline: false },
      { text: '아스팔트로', underline: true },
      { text: ' 덮여 있다.', underline: false },
    ])
  })

  it('turn a line break inside a paragraph into a new line, and drop an underline on spaces only', () => {
    expect(stateToExamText(stateOf(paragraph(plain('가'), { type: 'linebreak' }, underlined('  '), plain('나'))))).toBe('가\n  나')
  })

  it('flatten what was pasted in beyond paragraphs: a link keeps its text, a list gives a line per item', () => {
    const pasted = stateOf(
      { type: 'heading', children: [plain('제목')] },
      paragraph(plain('보기 '), { type: 'link', children: [underlined('여기')] }),
      { type: 'list', children: [{ type: 'listitem', children: [plain('하나')] }, { type: 'listitem', children: [plain('둘')] }] },
    )
    expect(stateToExamText(pasted)).toBe('제목\n보기 __여기__\n하나\n둘')
  })
})

describe('marks', () => {
  it('offer the first one the text does not have yet, then stay on the last', () => {
    expect(nextMark('', PLACE_MARKS)).toBe('㉠')
    expect(nextMark('( ㉠ ) 그래서 ( ㉡ )', PLACE_MARKS)).toBe('㉢')
    expect(nextMark('(가)(나)(다)(라)', PART_MARKS)).toBe('(라)')
  })
})
