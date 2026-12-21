// @vitest-environment jsdom
import { renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useAutoReadStore } from '@/shared/hooks/use-auto-read'

import type { SessionCard } from '../domain/session-card'
import { useReviewPageReading } from './session-games'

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

const page = (cardId: string, text: string) => ({ cardId, front: { text, lang: 'de-DE' }, back: { text: 'nghĩa', lang: 'vi-VN' } }) as unknown as SessionCard

describe('useReviewPageReading (AC-R18)', () => {
  const spoken: string[] = []
  beforeEach(() => {
    vi.useFakeTimers()
    spoken.length = 0
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance)
    vi.stubGlobal('speechSynthesis', { speak: (utterance: FakeUtterance) => spoken.push(utterance.text), cancel: vi.fn(), getVoices: () => [{ voiceURI: 'de-a', name: 'Anna', lang: 'de-DE' }] })
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    useAutoReadStore.setState({ enabled: false })
  })

  it('reads the word of each page when it opens while auto-read is on', () => {
    useAutoReadStore.setState({ enabled: true })
    const { rerender } = renderHook(({ card }) => useReviewPageReading(card), { initialProps: { card: page('a', 'Hund') as SessionCard | null } })
    vi.runAllTimers()
    expect(spoken).toEqual(['Hund'])
    rerender({ card: page('b', 'Katze') })
    vi.runAllTimers()
    expect(spoken).toEqual(['Hund', 'Katze'])
  })

  it('reads nothing while auto-read is off or the session is paused', () => {
    const { rerender } = renderHook(({ card }) => useReviewPageReading(card), { initialProps: { card: page('a', 'Hund') as SessionCard | null } })
    vi.runAllTimers()
    useAutoReadStore.setState({ enabled: true })
    rerender({ card: null })
    vi.runAllTimers()
    expect(spoken).toEqual([])
  })
})
