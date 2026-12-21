import { TEXT_TYPE_TO_FORMAT, createEditor } from 'lexical'
import { describe, expect, it } from 'vitest'

import { TEXT_FORMAT, linesToState, stateToLines, type EditorState } from './rich-text-state'

const text = (value: string, format = 0) => ({ type: 'text', text: value, format })
const paragraph = (...children: object[]) => ({ type: 'paragraph', children })
const stateOf = (...blocks: object[]) => ({ root: { type: 'root', children: blocks } }) as EditorState

describe('rich text state', () => {
  it('uses the format bits Lexical has', () => {
    expect(TEXT_FORMAT).toEqual({ bold: TEXT_TYPE_TO_FORMAT.bold, italic: TEXT_TYPE_TO_FORMAT.italic, underline: TEXT_TYPE_TO_FORMAT.underline })
  })

  it('is accepted by Lexical and comes back as the same lines', () => {
    const lines = [[{ text: '가', format: TEXT_FORMAT.bold }, { text: '나', format: TEXT_FORMAT.bold | TEXT_FORMAT.italic }], [], [{ text: '다', format: 0 }]]
    const editor = createEditor({ onError: (error) => { throw error } })
    editor.setEditorState(editor.parseEditorState(JSON.stringify(linesToState(lines))))
    expect(stateToLines(editor.getEditorState().toJSON() as unknown as EditorState)).toEqual(lines)
  })

  it('starts a new line at a line break inside a paragraph', () => {
    expect(stateToLines(stateOf(paragraph(text('가'), { type: 'linebreak' }, text('나'))))).toEqual([[{ text: '가', format: 0 }], [{ text: '나', format: 0 }]])
  })

  it('flattens what was pasted in beyond paragraphs: a link keeps its text, a list gives a line per item', () => {
    const pasted = stateOf(
      { type: 'heading', children: [text('제목')] },
      paragraph(text('보기 '), { type: 'link', children: [text('여기', TEXT_FORMAT.underline)] }),
      { type: 'list', children: [{ type: 'listitem', children: [text('하나')] }, { type: 'listitem', children: [text('둘')] }] },
    )
    expect(stateToLines(pasted).map((line) => line.map((run) => run.text).join(''))).toEqual(['제목', '보기 여기', '하나', '둘'])
  })
})
