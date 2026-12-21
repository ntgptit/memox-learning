import { writingCharCount, writingParagraphs, writingZone, type WritingTarget, type WritingZone } from './wongoji'

export type WritingCriterion = 'taskFulfillment' | 'coherence' | 'vocabularyGrammar' | 'mechanics'

export const WRITING_CRITERIA: readonly WritingCriterion[] = ['taskFulfillment', 'coherence', 'vocabularyGrammar', 'mechanics']

export type WritingIssueCode =
  | 'empty'
  | 'too_short'
  | 'too_long'
  | 'few_paragraphs'
  | 'few_connectors'
  | 'spoken_ending'
  | 'mixed_endings'
  | 'repetitive_vocabulary'
  | 'double_space'
  | 'space_before_punctuation'
  | 'missing_final_punctuation'

export type EndingStyle = 'written' | 'spoken' | 'mixed' | 'unknown'

export interface WritingPromptTarget extends WritingTarget {
  taskNumber?: number
}

export interface WritingRubricResult {
  source: 'local'
  overallPercent: number
  criteria: Record<WritingCriterion, number>
  issues: WritingIssueCode[]
  charCount: number
  zone: WritingZone
  paragraphCount: number
  connectorCount: number
  endingStyle: EndingStyle
}

export const WRITING_CONNECTORS: readonly string[] = [
  '그리고', '그러나', '하지만', '그런데', '그러므로', '따라서', '또한', '게다가', '반면', '반면에', '즉', '예를 들어', '예를 들면',
  '왜냐하면', '그래서', '결국', '결론적으로', '이처럼', '이와 같이', '우선', '먼저', '첫째', '둘째', '셋째', '마지막으로', '한편',
]

const LONG_WRITING_CHARS = 500
const PARAGRAPHS_FOR_LONG = 3
const CONNECTOR_POINTS = 10
const MAX_CONNECTOR_POINTS = 30
const FRESH_WORD_RATIO = 0.7
const MECHANICS_PENALTY = 12
const SENTENCE = /[^.!?\n]+[.!?]?/g

const clamp = (value: number) => Math.round(Math.min(100, Math.max(0, value)))

function sentencesOf(body: string): string[] {
  return [...body.matchAll(SENTENCE)].map(([sentence]) => sentence.trim()).filter((sentence) => /[가-힣]/.test(sentence))
}

function endingOf(sentence: string): 'written' | 'spoken' | null {
  const core = sentence.replace(/[.!?\s"'”’)]+$/u, '')
  if (/(니다|니까|요)$/.test(core)) return 'spoken'
  if (/다$/.test(core)) return 'written'
  return null
}

export function endingStyleOf(body: string): EndingStyle {
  const endings = sentencesOf(body).map(endingOf).filter((ending) => ending !== null)
  if (endings.length === 0) return 'unknown'
  const written = endings.filter((ending) => ending === 'written').length
  if (written === endings.length) return 'written'
  if (written === 0) return 'spoken'
  return 'mixed'
}

function writtenShare(body: string): number {
  const endings = sentencesOf(body).map(endingOf).filter((ending) => ending !== null)
  return endings.length === 0 ? 0 : endings.filter((ending) => ending === 'written').length / endings.length
}

export function connectorsIn(body: string): string[] {
  return WRITING_CONNECTORS.filter((connector) => body.includes(connector))
}

function taskScore(charCount: number, zone: WritingZone, target: WritingTarget): number {
  if (charCount === 0) return 0
  if (zone === 'optimal') return 100
  if (zone === 'short') return clamp((charCount / Math.max(1, target.minChars)) * 90)
  return clamp(100 - ((charCount - target.maxChars) / Math.max(1, target.maxChars)) * 200)
}

function wordVariety(body: string): number {
  const words = body.split(/\s+/).map((word) => word.replace(/[^\p{L}\p{N}]/gu, '')).filter((word) => word !== '')
  return words.length === 0 ? 0 : new Set(words).size / words.length
}

function mechanicsIssues(body: string): WritingIssueCode[] {
  const issues: WritingIssueCode[] = []
  if (/[^\n] {2,}[^\n]/.test(body)) issues.push('double_space')
  if (/[\p{L}\p{N}] +[.,!?]/u.test(body)) issues.push('space_before_punctuation')
  if (!/[.!?]["'”’)]?\s*$/u.test(body.trim())) issues.push('missing_final_punctuation')
  return issues
}

export function evaluateWritingRubricLocal(body: string, prompt: WritingPromptTarget): WritingRubricResult {
  const text = body.normalize('NFC')
  const charCount = writingCharCount(text)
  const zone = writingZone(charCount, prompt)
  const paragraphCount = writingParagraphs(text).length
  const connectors = connectorsIn(text)
  const endingStyle = endingStyleOf(text)
  const variety = wordVariety(text)
  const expectedParagraphs = prompt.maxChars >= LONG_WRITING_CHARS ? PARAGRAPHS_FOR_LONG : 1
  const blank = text.trim() === ''
  const issues: WritingIssueCode[] = []
  if (blank) issues.push('empty')
  else if (zone === 'short') issues.push('too_short')
  else if (zone === 'over') issues.push('too_long')
  if (!blank && paragraphCount < expectedParagraphs) issues.push('few_paragraphs')
  if (!blank && connectors.length < 2) issues.push('few_connectors')
  if (endingStyle === 'spoken') issues.push('spoken_ending')
  if (endingStyle === 'mixed') issues.push('mixed_endings')
  if (!blank && variety < FRESH_WORD_RATIO) issues.push('repetitive_vocabulary')
  const mechanics = blank ? [] : mechanicsIssues(text)
  issues.push(...mechanics)

  const criteria: Record<WritingCriterion, number> = blank
    ? { taskFulfillment: 0, coherence: 0, vocabularyGrammar: 0, mechanics: 0 }
    : {
        taskFulfillment: taskScore(charCount, zone, prompt),
        coherence: clamp(40 + 30 * Math.min(1, paragraphCount / expectedParagraphs) + Math.min(MAX_CONNECTOR_POINTS, connectors.length * CONNECTOR_POINTS)),
        vocabularyGrammar: clamp(70 * writtenShare(text) + 30 * Math.min(1, variety / FRESH_WORD_RATIO)),
        mechanics: clamp(100 - mechanics.length * MECHANICS_PENALTY),
      }
  const overallPercent = clamp(WRITING_CRITERIA.reduce((sum, name) => sum + criteria[name], 0) / WRITING_CRITERIA.length)
  return { source: 'local', overallPercent, criteria, issues, charCount, zone, paragraphCount, connectorCount: connectors.length, endingStyle }
}
