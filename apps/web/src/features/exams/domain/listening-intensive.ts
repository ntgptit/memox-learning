import { normalizeExamText } from './exam-grading'

export type DictationDifficulty = 'easy' | 'medium' | 'hard'

export const DICTATION_DIFFICULTIES: readonly DictationDifficulty[] = ['easy', 'medium', 'hard']

export interface TranscriptLine {
  index: number
  speaker: string | null
  text: string
}

export type DictationToken = { kind: 'text'; text: string; joinBefore: boolean } | { kind: 'blank'; id: string; answer: string; joinBefore: boolean }

export interface DictationLine {
  index: number
  speaker: string | null
  text: string
  tokens: DictationToken[]
  blankIds: string[]
}

export interface DictationBlankResult {
  id: string
  expected: string
  actual: string
  correct: boolean
}

export interface DictationGrade {
  blanks: DictationBlankResult[]
  correctCount: number
  total: number
  accuracyPercent: number
}

const SPEAKER_PREFIX = /^\s*([A-Za-zㄱ-ㆎ가-힣][A-Za-z0-9ㄱ-ㆎ가-힣 ]{0,7}?)\s*[:：]\s*/
const SENTENCE_END = /(?<=[.!?。？！…])\s+/
const EDGE_PUNCTUATION = /^([^\p{L}\p{N}]*)(.*?)([^\p{L}\p{N}]*)$/u
const MIN_BLANK_LETTERS = 2
const BLANK_SHARE: Record<DictationDifficulty, number> = { easy: 0, medium: 1 / 3, hard: 1 / 2 }

export function splitTranscriptLines(transcript: string): TranscriptLine[] {
  const lines: TranscriptLine[] = []
  let speaker: string | null = null
  for (const raw of transcript.normalize('NFC').split(/\r?\n/)) {
    let text = raw.trim()
    if (text === '') continue
    const prefix = SPEAKER_PREFIX.exec(text)
    if (prefix?.[1] !== undefined) {
      speaker = prefix[1].trim()
      text = text.slice(prefix[0].length).trim()
    }
    for (const sentence of text.split(SENTENCE_END)) {
      const clean = sentence.replace(/\s+/g, ' ').trim()
      if (clean !== '') lines.push({ index: lines.length, speaker, text: clean })
    }
  }
  return lines
}

interface Word {
  lead: string
  core: string
  trail: string
}

function wordOf(token: string): Word {
  const match = EDGE_PUNCTUATION.exec(token)
  return { lead: match?.[1] ?? '', core: match?.[2] ?? token, trail: match?.[3] ?? '' }
}

const letterCount = (text: string) => [...text].filter((char) => /[\p{L}\p{N}]/u.test(char)).length

function blankCount(candidates: number, difficulty: DictationDifficulty): number {
  if (candidates === 0) return 0
  if (difficulty === 'easy') return 1
  return Math.max(1, Math.round(candidates * BLANK_SHARE[difficulty]))
}

export function buildDictationLine(line: TranscriptLine, difficulty: DictationDifficulty): DictationLine {
  const words = line.text.split(' ').map(wordOf)
  const candidates = words
    .map((word, position) => ({ position, letters: letterCount(word.core) }))
    .filter((candidate) => candidate.letters >= MIN_BLANK_LETTERS)
  const chosen = new Set(
    candidates
      .toSorted((a, b) => b.letters - a.letters || a.position - b.position)
      .slice(0, blankCount(candidates.length, difficulty))
      .map((candidate) => candidate.position),
  )
  const tokens: DictationToken[] = []
  const blankIds: string[] = []
  words.forEach((word, position) => {
    const joinBefore = position === 0
    if (!chosen.has(position)) {
      tokens.push({ kind: 'text', text: `${word.lead}${word.core}${word.trail}`, joinBefore })
      return
    }
    if (word.lead !== '') tokens.push({ kind: 'text', text: word.lead, joinBefore })
    const id = `${line.index}-${position}`
    blankIds.push(id)
    tokens.push({ kind: 'blank', id, answer: word.core, joinBefore: joinBefore || word.lead !== '' })
    if (word.trail !== '') tokens.push({ kind: 'text', text: word.trail, joinBefore: true })
  })
  return { index: line.index, speaker: line.speaker, text: line.text, tokens, blankIds }
}

export function buildDictationExercise(lines: readonly TranscriptLine[], difficulty: DictationDifficulty): DictationLine[] {
  return lines.map((line) => buildDictationLine(line, difficulty))
}

function comparable(text: string): string {
  return normalizeExamText(text).replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
}

export function gradeDictationInput(expected: readonly DictationLine[], actual: Readonly<Record<string, string>>): DictationGrade {
  const blanks = expected.flatMap((line) =>
    line.tokens.flatMap((token) => {
      if (token.kind !== 'blank') return []
      const typed = actual[token.id] ?? ''
      return [{ id: token.id, expected: token.answer, actual: typed, correct: comparable(typed) !== '' && comparable(typed) === comparable(token.answer) }]
    }),
  )
  const correctCount = blanks.filter((blank) => blank.correct).length
  return { blanks, correctCount, total: blanks.length, accuracyPercent: blanks.length === 0 ? 0 : Math.round((correctCount / blanks.length) * 100) }
}

export function dictationLineText(line: Pick<DictationLine, 'tokens'>, fill: (token: Extract<DictationToken, { kind: 'blank' }>) => string): string {
  return line.tokens.map((token) => `${token.joinBefore ? '' : ' '}${token.kind === 'text' ? token.text : fill(token)}`).join('')
}
