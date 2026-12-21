import { fireEvent, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import type { GuessOption } from '../domain/guess-options'
import type { SessionCard } from '../domain/session-card'

import { GuessGame } from './guess-game'

const card = (id: string, front: string, back: string) => ({ cardId: id, front: { text: front, lang: 'ko' }, back: { text: back, lang: 'vi' } }) as unknown as SessionCard
const APPLE = card('c1', '사과', 'quả táo')
const OPTIONS: GuessOption[] = [
  { cardId: 'c1', text: 'quả táo' },
  { cardId: 'c2', text: 'quả lê' },
]

const vibrate = vi.fn()
beforeEach(() => {
  Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true })
  vibrate.mockClear()
})
afterEach(() => {
  Reflect.deleteProperty(navigator, 'vibrate')
})

describe('GuessGame, the feel of an answer (answer-feedback)', () => {
  it('buzzes twice and shakes a wrong pick, buzzes once and pops a right one', () => {
    renderWithIntl(<GuessGame card={APPLE} deckName={null} position="1/2" options={OPTIONS} onPick={vi.fn()} onRight={vi.fn()} onBusyChange={vi.fn()} />)
    const wrong = screen.getByRole('button', { name: /quả lê/ })
    expect(wrong.closest('li')).toHaveClass('shadow-card-rest', 'motion-card-lift')
    fireEvent.click(wrong)
    expect(vibrate).toHaveBeenLastCalledWith([40, 60, 40])
    expect(wrong.className).toContain('motion-safe:animate-shake')
    expect(wrong.closest('li')).not.toHaveClass('motion-card-lift')
  })

  it('pops a right pick and buzzes once', () => {
    renderWithIntl(<GuessGame card={APPLE} deckName={null} position="1/2" options={OPTIONS} onPick={vi.fn()} onRight={vi.fn()} onBusyChange={vi.fn()} />)
    const right = screen.getByRole('button', { name: /quả táo/ })
    fireEvent.click(right)
    expect(vibrate).toHaveBeenLastCalledWith(20)
    expect(right.className).toContain('motion-safe:animate-pop')
  })
})
