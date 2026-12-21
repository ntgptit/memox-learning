// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { SessionCard } from '@/features/study'
import { speak } from '@/shared/lib/speech'

import { useAutoPlay } from './use-auto-play'

const face = (text: string, lang: string) => ({ text, lang, dir: 'ltr' as const, languageLabel: lang })
const card = (id: string, front: string, lang: string): SessionCard => ({ cardId: id, front: face(front, lang), back: face('x', 'en') }) as SessionCard

class FakeUtterance {
  lang = ''
  rate = 1
  voice: unknown = null
  onend: (() => void) | null = null
  onerror: (() => void) | null = null
  readonly text: string
  constructor(text: string) {
    this.text = text
  }
}

describe('useAutoPlay without a voice for the language (AC-AU4f, Q-AU5)', () => {
  const uttered: string[] = []
  beforeEach(() => {
    vi.useFakeTimers()
    uttered.length = 0
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance)
    vi.stubGlobal('speechSynthesis', {
      speak: (utterance: FakeUtterance) => uttered.push(utterance.text),
      cancel: vi.fn(),
      getVoices: () => [{ voiceURI: 'en-a', name: 'Anna', lang: 'en-US' }],
    })
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('reads nothing, shows no dialog, and moves to the next card after exactly pauseMs + pauseBetweenCardsMs', async () => {
    const cards = [card('a', 'lá', 'vi'), card('b', 'cây', 'vi')]
    const { result } = renderHook(() => useAutoPlay({ cards, total: 2, complete: true, paused: false, pauseMs: 1000, pauseBetweenCardsMs: 500, repeat: false, speak }))
    await act(async () => void (await vi.advanceTimersByTimeAsync(1499)))
    expect(result.current.index).toBe(0)
    await act(async () => void (await vi.advanceTimersByTimeAsync(2)))
    expect(result.current.index).toBe(1)
    expect(uttered).toEqual([])
  })
})
