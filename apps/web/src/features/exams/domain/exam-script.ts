import { parseExamText } from '@/shared/lib/exam-text'

export type ExamScript = 'ko' | 'ja' | 'zh'

export interface AnnotatedExamRun {
  text: string
  reading: string | null
  underline: boolean
}

interface RubyRun {
  text: string
  reading: string | null
}

const RUBY_OPEN = '{'
const RUBY_SPLIT = '|'
const RUBY_CLOSE = '}'
const RUBY_MAX_BASE = 32
const RUBY_MAX_READING = 64

function isRubyStop(char: string): boolean {
  return char === RUBY_OPEN || char === RUBY_CLOSE || char === RUBY_SPLIT || char === '\n'
}

function readRubyAt(text: string, at: number): { base: string; reading: string; end: number } | null {
  const split = scanUntil(text, at + 1, RUBY_SPLIT, RUBY_MAX_BASE)
  if (split === null || split === at + 1) return null
  const close = scanUntil(text, split + 1, RUBY_CLOSE, RUBY_MAX_READING)
  if (close === null) return null
  const base = text.slice(at + 1, split)
  const reading = text.slice(split + 1, close)
  if (base.trim() === '' || reading.trim() === '') return null
  return { base, reading: reading.trim(), end: close + 1 }
}

function scanUntil(text: string, from: number, wanted: string, limit: number): number | null {
  for (let index = from; index < text.length && index - from <= limit; index += 1) {
    const char = text.charAt(index)
    if (char === wanted) return index
    if (isRubyStop(char)) return null
  }
  return null
}

function splitRuby(text: string): RubyRun[] {
  const runs: RubyRun[] = []
  let plainFrom = 0
  let index = text.indexOf(RUBY_OPEN)
  while (index !== -1) {
    const ruby = readRubyAt(text, index)
    if (ruby === null) {
      index = text.indexOf(RUBY_OPEN, index + 1)
      continue
    }
    if (index > plainFrom) runs.push({ text: text.slice(plainFrom, index), reading: null })
    runs.push({ text: ruby.base, reading: ruby.reading })
    plainFrom = ruby.end
    index = text.indexOf(RUBY_OPEN, plainFrom)
  }
  if (plainFrom < text.length) runs.push({ text: text.slice(plainFrom), reading: null })
  return runs
}

function pushRun(runs: AnnotatedExamRun[], run: AnnotatedExamRun): void {
  const last = runs.at(-1)
  if (last !== undefined && run.reading === null && last.reading === null && last.underline === run.underline) last.text += run.text
  else runs.push(run)
}

export function parseAnnotatedExamText(text: string): AnnotatedExamRun[] {
  const runs: AnnotatedExamRun[] = []
  for (const part of parseExamText(text)) {
    for (const ruby of splitRuby(part.text)) pushRun(runs, { text: ruby.text, reading: ruby.reading, underline: part.underline })
  }
  return runs
}

export function hasRubyAnnotations(text: string): boolean {
  return text.includes(RUBY_OPEN) && parseAnnotatedExamText(text).some((run) => run.reading !== null)
}

export function plainExamText(text: string): string {
  return parseAnnotatedExamText(text)
    .map((run) => run.text)
    .join('')
}

const HANGUL = /[ᄀ-ᇿ㄰-㆏가-힯]/u
const KANA = /[぀-ヿㇰ-ㇿｦ-ﾟ]/u
const HAN = /[㐀-䶿一-鿿豈-﫿]/u

export function detectExamScript(text: string): ExamScript | null {
  let hangul = 0
  let kana = 0
  let han = 0
  for (const run of parseAnnotatedExamText(text)) {
    for (const char of run.text + (run.reading ?? '')) {
      if (HANGUL.test(char)) hangul += 1
      else if (KANA.test(char)) kana += 1
      else if (HAN.test(char)) han += 1
    }
  }
  if (hangul > 0 && hangul >= kana + han) return 'ko'
  if (kana > 0) return 'ja'
  if (han > 0) return 'zh'
  return null
}
