import { DEFAULT_FILL_SEPARATORS } from '@/features/preferences'

export interface FillMatchOptions {
  separators?: readonly string[]
  lang?: string
  caseSensitive?: boolean
  caseByLanguage?: Readonly<Record<string, boolean>>
}

const BRACKETED = /\s*(?:[(（][^)）]*[)）]|[[［][^\]］]*[\]］]|[{｛][^}｝]*[}｝]|[<＜][^>＞]*[>＞])\s*/g
const OPTIONAL_HANGUL = /[(（](\p{Script=Hangul}+)[)）](?=\p{Script=Hangul})/gu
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

function withoutPunctuation(value: string, caseSensitive: boolean, lang: string | undefined): string {
  const stripped = value.replace(PUNCTUATION, '').replace(WHITESPACE, ' ').trim()
  return caseSensitive ? stripped : stripped.toLocaleLowerCase(lang)
}

function clean(value: string, caseSensitive: boolean, lang: string | undefined): string {
  return withoutPunctuation(value.replace(BRACKETED, ' '), caseSensitive, lang)
}

function cleanLiteral(value: string, caseSensitive: boolean, lang: string | undefined): string {
  return withoutPunctuation(value, caseSensitive, lang) || value.replace(WHITESPACE, ' ').trim()
}

function splitKeepingSeparators(value: string, separators: readonly string[]): { parts: string[]; between: string[] } {
  const brackets = new Map([...value.matchAll(BRACKETED)].map((match) => [match.index, match[0].length]))
  const parts: string[] = []
  const between: string[] = []
  let start = 0
  for (let index = 0; index < value.length; ) {
    const bracketed = brackets.get(index)
    const separator = bracketed === undefined ? separators.find((candidate) => candidate !== '' && value.startsWith(candidate, index)) : undefined
    if (separator === undefined) {
      index += bracketed ?? 1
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

function answerForms(answer: string): string[] {
  return [...new Set([answer, answer.replace(OPTIONAL_HANGUL, '$1'), answer.replace(OPTIONAL_HANGUL, '')])]
}

function matcherOf(typed: string, answer: string, options: FillMatchOptions) {
  const { separators = DEFAULT_FILL_SEPARATORS, lang } = options
  const caseSensitive = options.caseSensitive ?? fillCaseSensitive(lang, options.caseByLanguage)
  const typedPrepared = prepare(typed)
  const forms = answerForms(prepare(answer))
  const keepsBrackets = forms.every((form) => clean(form, caseSensitive, lang) === '')
  const cleanOf = keepsBrackets ? (value: string) => cleanLiteral(value, caseSensitive, lang) : (value: string) => clean(value, caseSensitive, lang)
  const partsOf = (value: string) => splitKeepingSeparators(value, separators)
  const answerParts = new Set(forms.flatMap((form) => partsOf(form).parts.map(cleanOf)).filter((part) => part !== ''))
  return { typedPrepared, forms, cleanOf, partsOf, answerParts }
}

export function isFillAnswerCorrect(typed: string, answer: string, options: FillMatchOptions = {}): boolean {
  const { typedPrepared, forms, cleanOf, partsOf, answerParts } = matcherOf(typed, answer, options)
  const typedClean = cleanOf(typedPrepared)
  if (typedClean === '') return false
  if (forms.some((form) => typedClean === cleanOf(form))) return true

  const typedParts = partsOf(typedPrepared).parts.map(cleanOf).filter((part) => part !== '')
  return typedParts.length > 0 && typedParts.every((part) => answerParts.has(part))
}

export interface FillTextSegment {
  text: string
  wrong: boolean
}

export function fillWrongParts(typed: string, answer: string, options: FillMatchOptions = {}): FillTextSegment[] {
  const { typedPrepared, forms, cleanOf, partsOf, answerParts } = matcherOf(typed, answer, options)

  const { parts, between } = partsOf(typedPrepared)
  if (parts.length > 1) {
    return parts.flatMap((part, index) => {
      const piece: FillTextSegment = { text: part, wrong: cleanOf(part) !== '' && !answerParts.has(cleanOf(part)) }
      const separator = between[index]
      return separator === undefined ? [piece] : [piece, { text: separator, wrong: false }]
    })
  }

  const typedChars = Array.from(typedPrepared)
  const sameStart = (answerChars: readonly string[]) => {
    let same = 0
    while (same < Math.min(typedChars.length, answerChars.length) && cleanOf(typedChars.slice(0, same + 1).join('')) === cleanOf(answerChars.slice(0, same + 1).join(''))) same += 1
    return { same, length: answerChars.length }
  }
  const best = forms.map((form) => sameStart(Array.from(form))).reduce((longest, form) => (form.same > longest.same ? form : longest))
  const segments: FillTextSegment[] = []
  if (best.same > 0) segments.push({ text: typedChars.slice(0, best.same).join(''), wrong: false })
  if (best.same < typedChars.length) segments.push({ text: typedChars.slice(best.same).join(''), wrong: true })
  else if (best.length > typedChars.length) segments.push({ text: '?', wrong: true })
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
