export interface SpeechJob {
  finished: Promise<void>
  outcome: Promise<'done' | 'error'>
  cancel: () => void
}

export type Speak = (text: string, lang: string) => SpeechJob

export const SPEECH_TIMEOUT_BASE_MS = 3000
export const SPEECH_TIMEOUT_PER_CHARACTER_MS = 150

export const SPEECH_RATES: readonly number[] = [0.75, 1, 1.25, 1.5]
export const DEFAULT_SPEECH_RATE = 1

export function isSpeechRate(value: unknown): value is number {
  return typeof value === 'number' && SPEECH_RATES.includes(value)
}

let speechRate = DEFAULT_SPEECH_RATE

export function setSpeechRate(rate: number): void {
  speechRate = isSpeechRate(rate) ? rate : DEFAULT_SPEECH_RATE
}

let spokenTextOf: (text: string) => string = (text) => text

export function setSpeechTextTransform(transform: (text: string) => string): void {
  spokenTextOf = transform
}

let chosenVoices: Readonly<Record<string, string>> = {}

export function setSpeechVoices(voices: Readonly<Record<string, string>>): void {
  chosenVoices = voices
}

export function isVoiceChoices(value: unknown): value is Record<string, string> {
  return typeof value === 'object' && value !== null && !Array.isArray(value) && Object.values(value).every((voice) => typeof voice === 'string')
}

function languageBase(tag: string): string {
  return tag.toLowerCase().split(/[-_]/)[0] ?? ''
}

export function voicesForLanguage(code: string): SpeechSynthesisVoice[] {
  if (!isSpeechSupported()) return []
  const base = languageBase(code)
  return (window.speechSynthesis.getVoices?.() ?? []).filter((voice) => languageBase(voice.lang) === base)
}

export function canSpeakLanguage(lang: string): boolean {
  return voicesForLanguage(lang).length > 0
}

export function onVoicesChanged(listener: () => void): () => void {
  if (!isSpeechSupported()) return () => undefined
  const synthesis = window.speechSynthesis
  synthesis.addEventListener?.('voiceschanged', listener)
  return () => synthesis.removeEventListener?.('voiceschanged', listener)
}

export interface SpeechProblem {
  lang: string
  kind: 'error'
}

const problemListeners = new Set<(problem: SpeechProblem) => void>()

export function onSpeechProblem(listener: (problem: SpeechProblem) => void): () => void {
  problemListeners.add(listener)
  return () => void problemListeners.delete(listener)
}

function reportProblem(problem: SpeechProblem): void {
  for (const listener of problemListeners) listener(problem)
}

const DONE: SpeechJob = { finished: Promise.resolve(), outcome: Promise.resolve('done'), cancel: () => undefined }

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined'
}

let current: SpeechSynthesisUtterance | null = null

export function stopSpeech(): void {
  if (isSpeechSupported()) window.speechSynthesis.cancel()
  current = null
}

export const speak: Speak = (written, lang) => {
  const text = spokenTextOf(written)
  if (!isSpeechSupported() || text.trim() === '') return DONE
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = lang
  utterance.rate = speechRate
  const voices = window.speechSynthesis.getVoices?.() ?? []
  const chosen = voices.find((voice) => voice.voiceURI === chosenVoices[languageBase(lang)])
  if (chosen !== undefined) utterance.voice = chosen
  else if (voices.length > 0 && !voices.some((voice) => languageBase(voice.lang) === languageBase(lang))) return DONE
  let settle: (outcome: 'done' | 'error') => void = () => undefined
  const outcome = new Promise<'done' | 'error'>((resolve) => {
    settle = resolve
  })
  const finished = new Promise<void>((resolve) => {
    const timer = window.setTimeout(() => {
      settle('done')
      resolve()
    }, SPEECH_TIMEOUT_BASE_MS + SPEECH_TIMEOUT_PER_CHARACTER_MS * text.length)
    const end = (result: 'done' | 'error') => {
      window.clearTimeout(timer)
      settle(result)
      resolve()
    }
    utterance.onend = () => end('done')
    utterance.onerror = (event) => {
      const failed = event.error !== 'canceled' && event.error !== 'interrupted' && event.error !== 'not-allowed'
      if (failed) reportProblem({ lang, kind: 'error' })
      end(failed ? 'error' : 'done')
    }
  })
  current = utterance
  try {
    window.speechSynthesis.speak(utterance)
  } catch {
    current = null
    return DONE
  }
  return {
    finished,
    outcome,
    cancel: () => {
      if (current === utterance) window.speechSynthesis.cancel()
    },
  }
}
