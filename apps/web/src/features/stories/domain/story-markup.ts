import { TEXT_FORMAT, linesToState, stateToLines, type EditorState, type Run } from '@/shared/lib/rich-text-state'

import type { Mark, MarkType } from './story-blocks'

const BOLD = '**'
const ITALIC = '*'

interface Styles {
  bold: boolean
  italic: boolean
}

function pushMark(marks: Mark[], type: MarkType, start: number, end: number): void {
  if (end > start) marks.push({ type, start, length: end - start })
}

export function parseMarkup(markup: string): { text: string; marks: Mark[] } {
  let text = ''
  const marks: Mark[] = []
  let boldFrom: number | null = null
  let italicFrom: number | null = null
  let index = 0
  while (index < markup.length) {
    if (markup[index] === '\\' && markup[index + 1] === '*') {
      text += '*'
      index += 2
      continue
    }
    if (markup.startsWith(BOLD, index)) {
      if (boldFrom === null) boldFrom = text.length
      else {
        pushMark(marks, 'bold', boldFrom, text.length)
        boldFrom = null
      }
      index += BOLD.length
      continue
    }
    if (markup[index] === ITALIC) {
      if (italicFrom === null) italicFrom = text.length
      else {
        pushMark(marks, 'italic', italicFrom, text.length)
        italicFrom = null
      }
      index += ITALIC.length
      continue
    }
    text += markup[index]
    index += 1
  }
  if (boldFrom !== null) pushMark(marks, 'bold', boldFrom, text.length)
  if (italicFrom !== null) pushMark(marks, 'italic', italicFrom, text.length)
  return { text, marks }
}

function stylesAt(marks: readonly Mark[], position: number): Styles {
  const styles: Styles = { bold: false, italic: false }
  for (const mark of marks) {
    if (position < mark.start || position >= mark.start + mark.length) continue
    styles[mark.type] = true
  }
  return styles
}

export function toMarkup(text: string, marks: readonly Mark[]): string {
  let markup = ''
  let current: Styles = { bold: false, italic: false }
  for (let position = 0; position <= text.length; position += 1) {
    const next = position === text.length ? { bold: false, italic: false } : stylesAt(marks, position)
    if (next.bold !== current.bold) markup += BOLD
    if (next.italic !== current.italic) markup += ITALIC
    current = next
    if (position === text.length) break
    const char = text[position] ?? ''
    markup += char === '*' ? '\\*' : char
  }
  return markup
}

export function markupToState(markup: string): EditorState {
  const { text, marks } = parseMarkup(markup)
  const lines: Run[][] = [[]]
  for (let position = 0; position < text.length; position += 1) {
    const char = text[position] ?? ''
    if (char === '\n') {
      lines.push([])
      continue
    }
    const styles = stylesAt(marks, position)
    const format = (styles.bold ? TEXT_FORMAT.bold : 0) | (styles.italic ? TEXT_FORMAT.italic : 0)
    const line = lines[lines.length - 1]!
    const last = line[line.length - 1]
    if (last !== undefined && last.format === format) last.text += char
    else line.push({ text: char, format })
  }
  return linesToState(lines)
}

export function stateToMarkup(state: EditorState): string {
  let text = ''
  const formats: number[] = []
  const lines = stateToLines(state)
  lines.forEach((line, index) => {
    if (index > 0) {
      text += '\n'
      formats.push((formats[formats.length - 1] ?? 0) & (line[0]?.format ?? 0))
    }
    for (const run of line) {
      text += run.text
      for (let at = 0; at < run.text.length; at += 1) formats.push(run.format)
    }
  })
  const marks: Mark[] = []
  for (const [type, bit] of [['bold', TEXT_FORMAT.bold], ['italic', TEXT_FORMAT.italic]] as const) {
    let from = -1
    for (let at = 0; at <= formats.length; at += 1) {
      const on = at < formats.length && ((formats[at] ?? 0) & bit) !== 0
      if (on && from < 0) from = at
      if (!on && from >= 0) {
        pushMark(marks, type, from, at)
        from = -1
      }
    }
  }
  return toMarkup(text, marks)
}
