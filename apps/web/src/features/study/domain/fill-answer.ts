import { DEFAULT_FILL_SEPARATORS } from '@/features/preferences'

export interface FillMatchOptions {
  separators?: readonly string[]
  lang?: string
  caseSensitive?: boolean
  caseByLanguage?: Readonly<Record<string, boolean>>
}

const BRACKETED = /\s*(?:\([^)]*\)|\[[^\]]*\]|\{[^}]*\}|<[^>]*>)\s*/g
const PUNCTUATION = /[\p{P}~～∼]/gu
const WHITESPACE = /\s+/g

export function isCaseSensitiveByDefault(lang: string | undefined): boolean {
  return lang?.toLowerCase().split('-')[0] === 'de'
}

export function fillCaseSensitive(languageCode: string | undefined, byLanguage: Readonly<Record<string, boolean>> = {}): boolean {
  const base = languageCode?.toLowerCase().split(/[-_]/)[0]
  const own = base === undefined ? undefined : byLanguage[base]
  return own ?? isCaseSensitiveByDefault(languageCode)
}

function prepare(value: string): string {
  return value.replaceAll(' ', ' ').normalize('NFC').trim()
}

function clean(value: string, caseSensitive: boolean, lang: string | undefined): string {
  const stripped = value.replace(BRACKETED, ' ').replace(PUNCTUATION, '').replace(WHITESPACE, ' ').trim()
  return caseSensitive ? stripped : stripped.toLocaleLowerCase(lang)
}

function splitParts(value: string, separators: readonly string[]): string[] {
  let parts = [value]
  for (const separator of separators) {
    if (separator === '') continue
    parts = parts.flatMap((part) => part.split(separator))
  }
  return parts
}

export function isFillAnswerCorrect(typed: string, answer: string, options: FillMatchOptions = {}): boolean {
  const { separators = DEFAULT_FILL_SEPARATORS, lang } = options
  const caseSensitive = options.caseSensitive ?? fillCaseSensitive(lang, options.caseByLanguage)
  const cleanOf = (value: string) => clean(value, caseSensitive, lang)

  const typedPrepared = prepare(typed)
  const answerPrepared = prepare(answer)
  const typedClean = cleanOf(typedPrepared)
  if (typedClean === '') return false
  if (typedClean === cleanOf(answerPrepared)) return true

  const answerParts = new Set(splitParts(answerPrepared, separators).map(cleanOf).filter((part) => part !== ''))
  const typedParts = splitParts(typedPrepared, separators).map(cleanOf).filter((part) => part !== '')
  return typedParts.length > 0 && typedParts.every((part) => answerParts.has(part))
}

export interface FillTextSegment {
  text: string
  wrong: boolean
}

function splitKeepingSeparators(value: string, separators: readonly string[]): { parts: string[]; between: string[] } {
  const parts: string[] = []
  const between: string[] = []
  let start = 0
  for (let index = 0; index < value.length; ) {
    const separator = separators.find((candidate) => candidate !== '' && value.startsWith(candidate, index))
    if (separator === undefined) {
      index += 1
      continue
    }
    parts.push(value.slice(start, index))
    between.push(separator)
    index += separator.length
    start = index
  }
  parts.push(value.slice(start))
  return { parts, between }
}

export function fillWrongParts(typed: string, answer: string, options: FillMatchOptions = {}): FillTextSegment[] {
  const { separators = DEFAULT_FILL_SEPARATORS, lang } = options
  const caseSensitive = options.caseSensitive ?? fillCaseSensitive(lang, options.caseByLanguage)
  const cleanOf = (value: string) => clean(value, caseSensitive, lang)
  const typedPrepared = prepare(typed)
  const answerPrepared = prepare(answer)

  const { parts, between } = splitKeepingSeparators(typedPrepared, separators)
  if (parts.length > 1) {
    const answerParts = new Set(splitParts(answerPrepared, separators).map(cleanOf).filter((part) => part !== ''))
    return parts.flatMap((part, index) => {
      const piece: FillTextSegment = { text: part, wrong: cleanOf(part) !== '' && !answerParts.has(cleanOf(part)) }
      const separator = between[index]
      return separator === undefined ? [piece] : [piece, { text: separator, wrong: false }]
    })
  }

  const typedChars = Array.from(typedPrepared)
  const answerChars = Array.from(answerPrepared)
  let same = 0
  while (same < Math.min(typedChars.length, answerChars.length) && cleanOf(typedChars.slice(0, same + 1).join('')) === cleanOf(answerChars.slice(0, same + 1).join(''))) same += 1
  const segments: FillTextSegment[] = []
  if (same > 0) segments.push({ text: typedChars.slice(0, same).join(''), wrong: false })
  if (same < typedChars.length) segments.push({ text: typedChars.slice(same).join(''), wrong: true })
  else if (answerChars.length > typedChars.length) segments.push({ text: '?', wrong: true })
  return segments
}

export type FillResolution = 'typed_correct' | 'typed_wrong_then_retry' | 'typed_wrong_then_i_was_right' | 'revealed'

export type FillOutcome = 'correct' | 'wrong' | 'replay_unrecorded'

export function fillOutcome(resolution: FillResolution, mode: 'learn' | 'review'): FillOutcome {
  switch (resolution) {
    case 'typed_correct':
    case 'typed_wrong_then_i_was_right':
      return 'correct'
    case 'typed_wrong_then_retry':
      return mode === 'learn' ? 'replay_unrecorded' : 'wrong'
    case 'revealed':
      return 'wrong'
  }
}

export function fillStays(resolution: FillResolution): boolean {
  return resolution === 'typed_wrong_then_retry' || resolution === 'revealed'
}
