import { parseExamText } from '@/shared/lib/exam-text'
import { TEXT_FORMAT, linesToState, stateToLines, type EditorState } from '@/shared/lib/rich-text-state'

export const PLACE_MARKS = ['㉠', '㉡', '㉢', '㉣'] as const
export const PART_MARKS = ['(가)', '(나)', '(다)', '(라)'] as const
export const GAP = '(      )'
export const WRITE_LINE = '______'
export function nextMark(text: string, marks: readonly string[]): string {
  return marks.find((mark) => !text.includes(mark)) ?? marks[marks.length - 1]!
}

export function examTextToState(text: string): EditorState {
  return linesToState(text.split('\n').map((line) => parseExamText(line).map((run) => ({ text: run.text, format: run.underline ? TEXT_FORMAT.underline : 0 }))))
}

export function stateToExamText(state: EditorState): string {
  return stateToLines(state)
    .map((line) => line.map((run) => ((run.format & TEXT_FORMAT.underline) !== 0 && run.text.trim() !== '' ? `__${run.text}__` : run.text)).join(''))
    .join('\n')
}
