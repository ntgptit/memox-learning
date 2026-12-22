// @vitest-environment jsdom
import { renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useAutoReadStore } from '@/shared/hooks/use-auto-read'

import type { SessionCard } from '../domain/session-card'
import { useGuessOptions, useReviewPageReading } from './session-games'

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

describe('useGuessOptions', () => {
  const answer = (cardId: string, text: string) => ({ cardId, front: { text: cardId, lang: 'ko' }, back: { text, lang: 'vi' } }) as unknown as SessionCard
  const NO_EXTRAS: never[] = []
  const cardsOf = (...cards: SessionCard[]) => new Map(cards.map((card) => [card.cardId, card]))

  it('offers the answer of the card asked when a reopened session asks another card under the same question number', () => {
    const cards = Array.from({ length: 20 }, (_, index) => answer(`c${index}`, `nghĩa ${index}`))
    const { result } = renderHook(() => useGuessOptions(cardsOf(...cards), NO_EXTRAS))
    result.current('guess:0', cards[0]!)
    for (const card of cards) expect(result.current('guess:0', card).map((option) => option.cardId)).toContain(card.cardId)
  })

  it('keeps the drawn options of a question, with the text of a card edited meanwhile (BR-WORD-02)', () => {
    const other = answer('b', 'khác')
    const { result, rerender } = renderHook(({ card }) => useGuessOptions(cardsOf(card, other), NO_EXTRAS), { initialProps: { card: answer('a', 'cũ') } })
    const before = result.current('guess:0', answer('a', 'cũ'))
    rerender({ card: answer('a', 'mới') })
    const after = result.current('guess:0', answer('a', 'mới'))
    expect(after.map((option) => option.cardId)).toEqual(before.map((option) => option.cardId))
    expect(after.find((option) => option.cardId === 'a')?.text).toBe('mới')
  })
})
