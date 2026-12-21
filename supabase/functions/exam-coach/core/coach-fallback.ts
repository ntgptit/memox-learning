import type { CoachContext, CoachLocale, CoachPayload, CoachSkill, CoachVocabulary } from './coach-types.ts'

const MAX_TEXT = 600
const MAX_VOCABULARY = 6
const FINGERPRINT_VERSION = 2

function normalizeText(text: string): string {
  return text.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase()
}

function canonicalAnswer(answer: unknown): unknown {
  if (answer === null || answer === undefined) return null
  if (typeof answer === 'number') return Number.isFinite(answer) ? answer : null
  if (typeof answer === 'string') {
    const text = normalizeText(answer)
    return text === '' ? null : text
  }
  return JSON.stringify(answer)
}

export interface FingerprintInput {
  versionId: string
  questionRef: string
  locale: CoachLocale
  answer: unknown
  transcriptVisible: boolean
}

/**
 * The cache key of one explanation: the SHA-256 hex digest (64 ASCII characters, within the 128-byte column limit for any answer)
 * of a versioned canonical JSON of the version, question, locale, normalized answer and whether the transcript was visible.
 */
export async function answerFingerprint({ versionId, questionRef, locale, answer, transcriptVisible }: FingerprintInput): Promise<string> {
  const canonical = JSON.stringify({ v: FINGERPRINT_VERSION, versionId, questionRef, locale, answer: canonicalAnswer(answer), transcriptVisible })
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonical))
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

function cleanText(value: unknown): string {
  if (typeof value !== 'string') return ''
  const text = value.replace(/\s+/g, ' ').trim()
  return text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT - 1)}…` : text
}

/** Keeps a payload (from the model or the cache) to the shape and sizes the app expects; null when it is not one. */
export function sanitizePayload(value: unknown): CoachPayload | null {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return null
  const raw = value as Record<string, unknown>
  const vocabulary: CoachVocabulary[] = Array.isArray(raw.vocabulary)
    ? raw.vocabulary
        .map((item) => (item !== null && typeof item === 'object' ? (item as Record<string, unknown>) : {}))
        .map((item) => ({ term: cleanText(item.term).slice(0, 60), meaning: cleanText(item.meaning).slice(0, 160) }))
        .filter((item) => item.term !== '')
        .slice(0, MAX_VOCABULARY)
    : []
  const payload = { whyWrong: cleanText(raw.whyWrong), keyClue: cleanText(raw.keyClue), studyTip: cleanText(raw.studyTip), vocabulary }
  if (payload.whyWrong === '' && payload.keyClue === '' && payload.studyTip === '') return null
  return payload
}

interface Phrases {
  blank: string
  chose: (chosen: string, right: string) => string
  wroteFill: (written: string, right: string) => string
  correct: string
  noClue: string
  tips: Record<CoachSkill, string>
}

const PHRASES: Record<CoachLocale, Phrases> = {
  vi: {
    blank: 'Bạn đã bỏ trống câu này.',
    chose: (chosen, right) => `Bạn chọn ${chosen}, nhưng đáp án đúng là ${right}.`,
    wroteFill: (written, right) => `Bạn viết "${written}", nhưng đáp án đúng là "${right}".`,
    correct: 'Bạn đã trả lời đúng câu này.',
    noClue: 'Đọc lại lời giải để tìm chỗ đề bài cho đáp án.',
    tips: {
      listening: 'Nghe lại đoạn có câu then chốt, chú ý từ nối và câu cuối của người nói; luyện chép chính tả câu đó.',
      reading: 'Gạch chân từ khoá của câu hỏi rồi tìm câu đồng nghĩa trong bài trước khi xem các lựa chọn.',
    },
  },
  en: {
    blank: 'You left this question blank.',
    chose: (chosen, right) => `You chose ${chosen}, but the answer is ${right}.`,
    wroteFill: (written, right) => `You wrote "${written}", but the answer is "${right}".`,
    correct: 'You answered this question correctly.',
    noClue: 'Read the explanation again to find where the question gives the answer away.',
    tips: {
      listening: 'Replay the part with the key sentence, listen for connectors and the speaker’s last line, then write that sentence down.',
      reading: 'Underline the keywords of the question and find the sentence in the passage that says the same thing before reading the options.',
    },
  },
  ko: {
    blank: '이 문제를 풀지 않았습니다.',
    chose: (chosen, right) => `${chosen}을(를) 골랐지만 정답은 ${right}입니다.`,
    wroteFill: (written, right) => `"${written}"(이)라고 썼지만 정답은 "${right}"입니다.`,
    correct: '이 문제를 맞혔습니다.',
    noClue: '해설을 다시 읽고 정답의 근거가 되는 부분을 찾으십시오.',
    tips: {
      listening: '핵심 문장이 나오는 부분을 다시 듣고 접속 표현과 마지막 말에 주의하며 그 문장을 받아쓰십시오.',
      reading: '질문의 핵심어에 밑줄을 긋고 선택지를 보기 전에 글에서 같은 뜻의 문장을 찾으십시오.',
    },
  },
}

const HANGUL_WORD = /[가-힣]{2,}/g
const TRAILING_PARTICLE = /(은|는|이|가|을|를|에|에서|의|도|로|으로|와|과|만|께서|한테|에게)$/

function optionLabel(options: readonly string[], position: number): string {
  const body = options[position - 1]
  return body === undefined || body === '' ? `(${position})` : `(${position}) ${body}`
}

function rightText(grant: CoachContext['grant']): string {
  const { rightAnswer, question } = grant
  if (typeof rightAnswer === 'number') return optionLabel(question.options, rightAnswer)
  if (Array.isArray(rightAnswer)) return rightAnswer.filter((item): item is string => typeof item === 'string').join(' / ')
  return ''
}

function isCorrect(grant: CoachContext['grant']): boolean {
  if (grant.isCorrect) return true
  const { rightAnswer, userAnswer } = grant
  if (typeof rightAnswer === 'number') return userAnswer === rightAnswer
  if (Array.isArray(rightAnswer) && typeof userAnswer === 'string') return rightAnswer.some((item) => typeof item === 'string' && normalizeText(item) === normalizeText(userAnswer))
  return false
}

function sentences(text: string): string[] {
  return text
    .split(/(?<=[.!?。？！])\s+|\n+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence !== '')
}

function wordsOf(text: string): string[] {
  return [...text.matchAll(HANGUL_WORD)].map(([word]) => word.replace(TRAILING_PARTICLE, '')).filter((word) => word.length >= 2)
}

function keyClueOf(grant: CoachContext['grant']): string {
  const target = new Set(wordsOf(`${rightText(grant)} ${grant.question.prompt}`))
  const source = `${grant.transcript ?? ''}\n${grant.question.passage}`
  let best = ''
  let bestScore = 0
  for (const sentence of sentences(source)) {
    const score = wordsOf(sentence).filter((word) => target.has(word)).length
    if (score > bestScore) {
      best = sentence
      bestScore = score
    }
  }
  if (best !== '') return best
  return sentences(grant.explanation)[0] ?? ''
}

function vocabularyOf(grant: CoachContext['grant'], clue: string): CoachVocabulary[] {
  const seen = new Set<string>()
  const terms: CoachVocabulary[] = []
  for (const word of wordsOf(`${rightText(grant)} ${clue}`)) {
    if (seen.has(word)) continue
    seen.add(word)
    terms.push({ term: word, meaning: '' })
    if (terms.length >= MAX_VOCABULARY) break
  }
  return terms
}

/** A helpful structured answer built from the key, the explanation and the transcript alone: used when no model is configured or it fails. */
export function buildFallbackCoach({ locale, grant }: CoachContext): CoachPayload {
  const phrases = PHRASES[locale]
  const right = rightText(grant)
  let verdict: string
  if (isCorrect(grant)) verdict = phrases.correct
  else if (grant.userAnswer === null || grant.userAnswer === undefined || grant.userAnswer === '') verdict = phrases.blank
  else if (typeof grant.userAnswer === 'number') verdict = phrases.chose(optionLabel(grant.question.options, grant.userAnswer), right)
  else verdict = phrases.wroteFill(String(grant.userAnswer), right)
  const why = [verdict, cleanText(grant.explanation)].filter((part) => part !== '').join(' ')
  const clue = keyClueOf(grant)
  return {
    whyWrong: cleanText(why),
    keyClue: cleanText(clue === '' ? phrases.noClue : clue),
    studyTip: phrases.tips[grant.skill],
    vocabulary: vocabularyOf(grant, clue),
  }
}
