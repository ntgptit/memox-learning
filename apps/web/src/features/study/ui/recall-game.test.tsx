import { act, fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { SessionCard } from '../domain/session-card'

import { RecallGame, type RecallGameProps } from './recall-game'
import { SessionFrame } from './session-frame'

const CARD: SessionCard = {
  cardId: 'c1',
  front: { text: '사과', lang: 'ko', dir: 'ltr', languageLabel: 'KO' },
  back: { text: 'quả táo', lang: 'vi', dir: 'ltr', languageLabel: 'VI' },
}

function renderRecall(overrides: Partial<RecallGameProps> = {}) {
  const onAnswer = vi.fn()
  const onRevealed = vi.fn()
  const view = renderWithIntl(
    <SessionFrame title="Món ăn Hàn Quốc" exitLabel="Thoát phiên học" onExit={vi.fn()} counter="1 / 4" progress={25} progressLabel="Tiến độ phiên học">
      <RecallGame
        card={CARD}
        deckName="Món ăn Hàn Quốc"
        position="Thẻ 1 trên 4"
        timerSeconds={10}
        onAnswer={onAnswer}
        onRevealed={onRevealed}
        gradeHints={{ forgot: 'Về hộp 1', remembered: 'Lên hộp 3' }}
        maturity={{ index: 2, label: 'Đang học' }}
        {...overrides}
      />
    </SessionFrame>,
  )
  return { ...view, onAnswer, onRevealed }
}

afterEach(() => {
  vi.useRealTimers()
})

describe('RecallGame (SCR-C-GAME-RECALL)', () => {
  it('hides the word behind a countdown, reveals both faces with equal-grid grade tiles, and satisfies DOM contracts', () => {
    const { container, onAnswer, onRevealed } = renderRecall()
    expect(container.querySelector('[data-part="focusmain/cl/chip"]')).toHaveTextContent(/\d+/)
    expect(screen.getByRole('button', { name: 'Hiện đáp án' })).toBeInTheDocument()
    assertScreenContracts(container)

    fireEvent.click(screen.getByRole('button', { name: 'Hiện đáp án' }))
    expect(onRevealed).toHaveBeenCalledTimes(1)
    expect(screen.getByText('사과')).toHaveAttribute('lang', 'ko')
    expect(screen.getByText('Về hộp 1')).toBeInTheDocument()
    expect(screen.getByText('Lên hộp 3')).toBeInTheDocument()
    assertScreenContracts(container)

    fireEvent.click(screen.getByRole('button', { name: /Nhớ/ }))
    expect(onAnswer).toHaveBeenCalledWith(true)
  })

  it('flips to timeUp when the timer expires and advances with a single primary button', () => {
    vi.useFakeTimers()
    const { container, onAnswer } = renderRecall({ timerSeconds: 3 })
    act(() => {
      vi.advanceTimersByTime(3100)
    })
    const nextButton = screen.getByRole('button', { name: 'Tiếp' })
    expect(nextButton).toBeInTheDocument()
    assertScreenContracts(container)

    fireEvent.click(nextButton)
    expect(onAnswer).toHaveBeenCalledWith(false)
  })

  it('keeps the revealed word a direct child of the card body, so it centres with the meaning instead of sticking to the rule', () => {
    const { container } = renderRecall()
    fireEvent.click(screen.getByRole('button', { name: 'Hiện đáp án' }))
    const word = screen.getByText('사과')
    expect(word).toHaveAttribute('aria-live', 'polite')
    expect(word.matches(':first-child')).toBe(true)
    expect(word.parentElement).toBe(container.querySelector('[data-face="back"] [data-slot="game-card-body"]'))
    expect(word.parentElement).toHaveClass('py-2', 'md:py-4')
  })

  it('shows only the keys that work before and after the reveal', () => {
    const { container } = renderRecall({ onSpeak: vi.fn() })
    const caps = () => [...container.querySelectorAll('kbd')].map((cap) => cap.textContent)
    expect(caps()).toEqual(['Space'])
    fireEvent.click(screen.getByRole('button', { name: 'Hiện đáp án' }))
    expect(caps()).toEqual(['1', '2', 'R'])
  })
})
