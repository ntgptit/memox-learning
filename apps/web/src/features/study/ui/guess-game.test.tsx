import { act, fireEvent, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { GuessOption } from '../domain/guess-options'
import type { SessionCard } from '../domain/session-card'

import { GUESS_LOCK_MS, GuessGame } from './guess-game'
import { SessionFrame } from './session-frame'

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
  vi.useRealTimers()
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

  it('satisfies Layer 3/4 DOM screen contracts inside SessionFrame (SCR-C-GAME-GUESS)', () => {
    const { container } = renderWithIntl(
      <SessionFrame title="Món ăn Hàn Quốc" exitLabel="Thoát phiên học" onExit={vi.fn()} counter="1 / 2" progress={50} progressLabel="Tiến độ phiên học">
        <GuessGame card={APPLE} deckName="Món ăn Hàn Quốc" position="1/2" options={OPTIONS} onPick={vi.fn()} onRight={vi.fn()} onBusyChange={vi.fn()} />
      </SessionFrame>,
    )
    assertScreenContracts(container)
  })

  it('answers in the place of the forget button, so the page keeps its height, then gives the button back', () => {
    vi.useFakeTimers()
    renderWithIntl(<GuessGame card={APPLE} deckName={null} position="1/2" options={OPTIONS} onPick={vi.fn()} onRight={vi.fn()} onBusyChange={vi.fn()} onForget={vi.fn()} />)
    const forget = screen.getByRole('button', { name: 'Tôi quên từ này' })
    fireEvent.click(screen.getByRole('button', { name: /quả lê/ }))
    expect(forget).toHaveClass('invisible')
    expect(screen.getByRole('status')).toHaveTextContent('Chưa đúng, chọn lại')
    expect(screen.getByRole('status').parentElement).toBe(forget.parentElement)
    act(() => vi.advanceTimersByTime(GUESS_LOCK_MS))
    expect(forget).not.toHaveClass('invisible')
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })
})
