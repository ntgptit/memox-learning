// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { canSpeakLanguage, onSpeechProblem, onVoicesChanged, setSpeechRate, setSpeechTextTransform, setSpeechVoices, speak, voicesForLanguage, type SpeechProblem, SPEECH_TIMEOUT_BASE_MS, SPEECH_TIMEOUT_PER_CHARACTER_MS } from './speech'

class FakeUtterance {
  lang = ''
  rate = 1
  onend: (() => void) | null = null
  voice: unknown = null
  onerror: ((event: { error: string }) => void) | null = null
  readonly text: string
  constructor(text: string) {
    this.text = text
  }
}

describe('speak', () => {
  let spoken: FakeUtterance[]
  let voices: { voiceURI: string; name: string; lang: string }[]
  beforeEach(() => {
    spoken = []
    vi.useFakeTimers()
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance)
    voices = []
    vi.stubGlobal('speechSynthesis', { speak: (utterance: FakeUtterance) => spoken.push(utterance), cancel: vi.fn(), getVoices: () => voices })
  })
  afterEach(() => {
    setSpeechTextTransform((text) => text)
    setSpeechVoices({})
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('speaks the transformed text and says nothing when nothing is left', () => {
    setSpeechTextTransform((text) => text.replace(/\(.*?\)/g, ''))
    speak('run (verb)', 'en')
    expect(spoken[0]?.text).toBe('run ')
    speak('(only a note)', 'en')
    expect(spoken).toHaveLength(1)
  })

  it('speaks in the language and finishes when the browser says so', async () => {
    const job = speak('leaf', 'en')
    expect(spoken[0]?.text).toBe('leaf')
    expect(spoken[0]?.lang).toBe('en')
    let done = false
    void job.finished.then(() => (done = true))
    await vi.advanceTimersByTimeAsync(0)
    expect(done).toBe(false)
    spoken[0]?.onend?.()
    await vi.advanceTimersByTimeAsync(0)
    expect(done).toBe(true)
  })

  it('finishes on an error too', async () => {
    const job = speak('leaf', 'en')
    spoken[0]?.onerror?.({ error: 'synthesis-failed' })
    await expect(job.finished).resolves.toBeUndefined()
  })

  it('does not wait for ever when the browser never reports the end', async () => {
    let done = false
    void speak('leaf', 'en').finished.then(() => (done = true))
    await vi.advanceTimersByTimeAsync(SPEECH_TIMEOUT_BASE_MS + SPEECH_TIMEOUT_PER_CHARACTER_MS * 4 - 1)
    expect(done).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    expect(done).toBe(true)
  })

  it('has nothing to say for an empty text', async () => {
    await expect(speak('  ', 'en').finished).resolves.toBeUndefined()
    expect(spoken).toHaveLength(0)
  })

  it('reads at the chosen speed, and a speed outside the choices means the normal one', () => {
    setSpeechRate(1.5)
    void speak('leaf', 'en')
    expect(spoken[0]?.rate).toBe(1.5)
    setSpeechRate(3)
    void speak('leaf', 'en')
    expect(spoken[1]?.rate).toBe(1)
  })

  it('uses the voice chosen for the language, and the device default for others', () => {
    voices = [
      { voiceURI: 'en-a', name: 'Anna', lang: 'en-US' },
      { voiceURI: 'en-b', name: 'Ben', lang: 'en-GB' },
      { voiceURI: 'vi-a', name: 'Linh', lang: 'vi-VN' },
    ]
    setSpeechVoices({ en: 'en-b' })
    speak('leaf', 'en')
    speak('lá', 'vi')
    expect(spoken[0]?.voice).toMatchObject({ name: 'Ben' })
    expect(spoken[1]?.voice).toBeNull()
    expect(voicesForLanguage('en').map((voice) => voice.name)).toEqual(['Anna', 'Ben'])
  })

  it('skips a language with no voice silently (no utterance, a finished job), reports a voice that fails, not a cancelled text (Q-AU5)', async () => {
    const problems: SpeechProblem[] = []
    const stop = onSpeechProblem((problem) => problems.push(problem))
    voices = [{ voiceURI: 'en-a', name: 'Anna', lang: 'en-US' }]
    const skipped = speak('lá', 'vi')
    await expect(skipped.finished).resolves.toBeUndefined()
    expect(spoken).toHaveLength(0)
    speak('leaf', 'en')
    spoken[0]?.onerror?.({ error: 'canceled' })
    spoken[0]?.onerror?.({ error: 'interrupted' })
    spoken[0]?.onerror?.({ error: 'not-allowed' })
    expect(problems).toEqual([])
    spoken[0]?.onerror?.({ error: 'synthesis-failed' })
    expect(problems).toEqual([{ lang: 'en', kind: 'error' }])
    stop()
    speak('leaf', 'en')
    spoken[1]?.onerror?.({ error: 'synthesis-failed' })
    expect(problems).toHaveLength(1)
  })

  it('treats a reading the browser blocks as read: no problem, no throw, the job finishes (AC-F8)', async () => {
    const problems: SpeechProblem[] = []
    const stop = onSpeechProblem((problem) => problems.push(problem))
    const job = speak('leaf', 'en')
    spoken[0]?.onerror?.({ error: 'not-allowed' })
    await expect(job.finished).resolves.toBeUndefined()
    vi.stubGlobal('speechSynthesis', {
      speak: () => {
        throw new DOMException('blocked', 'NotAllowedError')
      },
      cancel: vi.fn(),
      getVoices: () => voices,
    })
    const refused = speak('leaf', 'en')
    await expect(refused.finished).resolves.toBeUndefined()
    expect(() => refused.cancel()).not.toThrow()
    stop()
    expect(problems).toEqual([])
  })

  it('reports how a job ended: error for a voice failure, done for spoken, cancelled, blocked, no voice, empty and timeout (BR-AUTO-003)', async () => {
    const ended = speak('leaf', 'en')
    spoken[0]?.onend?.()
    await expect(ended.outcome).resolves.toBe('done')

    const failed = speak('leaf', 'en')
    spoken[1]?.onerror?.({ error: 'synthesis-failed' })
    await expect(failed.outcome).resolves.toBe('error')
    await expect(failed.finished).resolves.toBeUndefined()

    for (const reason of ['canceled', 'interrupted', 'not-allowed']) {
      const job = speak('leaf', 'en')
      spoken.at(-1)?.onerror?.({ error: reason })
      await expect(job.outcome).resolves.toBe('done')
    }

    await expect(speak('  ', 'en').outcome).resolves.toBe('done')
    voices = [{ voiceURI: 'en-a', name: 'Anna', lang: 'en-US' }]
    await expect(speak('lá', 'vi').outcome).resolves.toBe('done')

    const slow = speak('leaf', 'en')
    await vi.advanceTimersByTimeAsync(SPEECH_TIMEOUT_BASE_MS + SPEECH_TIMEOUT_PER_CHARACTER_MS * 4)
    await expect(slow.outcome).resolves.toBe('done')
  })

  it('says nothing about voices while the browser has not listed any yet', () => {
    const problems: SpeechProblem[] = []
    const stop = onSpeechProblem((problem) => problems.push(problem))
    speak('leaf', 'en')
    stop()
    expect(problems).toEqual([])
  })
})

describe('canSpeakLanguage and onVoicesChanged', () => {
  afterEach(() => vi.unstubAllGlobals())

  function stubSynthesis(voices: { voiceURI: string; name: string; lang: string }[]) {
    const listeners = new Set<() => void>()
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance)
    vi.stubGlobal('speechSynthesis', {
      speak: vi.fn(),
      cancel: vi.fn(),
      getVoices: () => voices,
      addEventListener: (type: string, listener: () => void) => type === 'voiceschanged' && listeners.add(listener),
      removeEventListener: (type: string, listener: () => void) => type === 'voiceschanged' && listeners.delete(listener),
    })
    return { listeners, fire: () => [...listeners].forEach((listener) => listener()) }
  }

  it('is true when a voice has the same base language (en matches en-US, case and separator aside)', () => {
    stubSynthesis([{ voiceURI: 'a', name: 'Anna', lang: 'en-US' }, { voiceURI: 'b', name: 'Linh', lang: 'vi_VN' }])
    expect(canSpeakLanguage('en')).toBe(true)
    expect(canSpeakLanguage('EN-gb')).toBe(true)
    expect(canSpeakLanguage('vi')).toBe(true)
  })

  it('is false for a language with no voice, an empty voice list, and without speech synthesis', () => {
    stubSynthesis([{ voiceURI: 'a', name: 'Anna', lang: 'en-US' }])
    expect(canSpeakLanguage('ko')).toBe(false)
    stubSynthesis([])
    expect(canSpeakLanguage('en')).toBe(false)
    vi.unstubAllGlobals()
    expect(canSpeakLanguage('en')).toBe(false)
  })

  it('tells when the voice list changes, until stopped', () => {
    const voices: { voiceURI: string; name: string; lang: string }[] = []
    const { listeners, fire } = stubSynthesis(voices)
    const listener = vi.fn()
    const stop = onVoicesChanged(listener)
    expect(canSpeakLanguage('ko')).toBe(false)
    voices.push({ voiceURI: 'k', name: 'Yuna', lang: 'ko-KR' })
    fire()
    expect(listener).toHaveBeenCalledOnce()
    expect(canSpeakLanguage('ko')).toBe(true)
    stop()
    fire()
    expect(listener).toHaveBeenCalledOnce()
    expect(listeners.size).toBe(0)
  })

  it('returns a no-op stop without speech synthesis, and tolerates a synthesis without event methods', () => {
    expect(() => onVoicesChanged(vi.fn())()).not.toThrow()
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance)
    vi.stubGlobal('speechSynthesis', { speak: vi.fn(), cancel: vi.fn(), getVoices: () => [] })
    expect(() => onVoicesChanged(vi.fn())()).not.toThrow()
  })
})
