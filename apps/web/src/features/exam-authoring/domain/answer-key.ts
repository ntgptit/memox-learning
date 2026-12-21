import type { ExamAuthoring } from './exam-authoring'

export interface AnswerKeyEntry {
  number: number
  correct: number
}

export interface ParsedAnswerKey {
  entries: AnswerKeyEntry[]
  unread: string[]
  repeated: number[]
}

const CIRCLED = '①②③④⑤⑥⑦⑧⑨'
const SEPARATOR = '[-‐‑–—.．)）:：=]'
const PAIR = new RegExp(`(\\d+)\\s*(?:${SEPARATOR}\\s*|\\s+)([1-9])(?!\\d)|(\\d+)\\s*(?:${SEPARATOR}\\s*)?([${CIRCLED}])`, 'gu')
const GAP = /^[\s,，;；、]*$/u

export function parseAnswerKey(text: string): ParsedAnswerKey {
  const answers = new Map<number, number>()
  const repeated = new Set<number>()
  const unread: string[] = []
  let end = 0
  const skipped = (piece: string) => {
    for (const part of piece.split(/[\s,，;；、]+/u)) if (part !== '') unread.push(part)
  }
  for (const match of text.matchAll(PAIR)) {
    const between = text.slice(end, match.index)
    if (!GAP.test(between)) skipped(between)
    end = match.index + match[0].length
    const number = Number(match[1] ?? match[3])
    const correct = match[2] === undefined ? CIRCLED.indexOf(match[4]!) + 1 : Number(match[2])
    if (number < 1) {
      skipped(match[0])
      continue
    }
    if (answers.has(number)) repeated.add(number)
    answers.delete(number)
    answers.set(number, correct)
  }
  const rest = text.slice(end)
  if (!GAP.test(rest)) skipped(rest)
  const entries = [...answers].map(([number, correct]) => ({ number, correct })).sort((a, b) => a.number - b.number)
  return { entries, unread, repeated: [...repeated].sort((a, b) => a - b) }
}

export interface AnswerKeyPreview {
  changes: { number: number; from: number | null; to: number }[]
  unchanged: number
  unknown: number[]
  outOfRange: { number: number; correct: number; options: number }[]
  fill: number[]
  stillMissing: number[]
}

export function previewAnswerKey(entries: readonly AnswerKeyEntry[], authoring: Pick<ExamAuthoring, 'groups'>): AnswerKeyPreview {
  const questions = new Map(authoring.groups.flatMap((group) => group.questions).map((question) => [question.number, question]))
  const preview: AnswerKeyPreview = { changes: [], unchanged: 0, unknown: [], outOfRange: [], fill: [], stillMissing: [] }
  const given = new Set<number>()
  for (const { number, correct } of entries) {
    const question = questions.get(number)
    if (question === undefined) preview.unknown.push(number)
    else if (question.type !== 'mcq') preview.fill.push(number)
    else if (correct > question.options.length) preview.outOfRange.push({ number, correct, options: question.options.length })
    else {
      given.add(number)
      if (question.correct === correct) preview.unchanged += 1
      else preview.changes.push({ number, from: question.correct, to: correct })
    }
  }
  for (const question of questions.values()) if (question.type === 'mcq' && question.correct === null && !given.has(question.number)) preview.stillMissing.push(question.number)
  preview.stillMissing.sort((a, b) => a - b)
  return preview
}
