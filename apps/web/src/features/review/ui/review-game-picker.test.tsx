import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import { ReviewGamePicker } from './review-game-picker'

describe('ReviewGamePicker (S08, SCR-C-REVIEW-GAME-PICKER)', () => {
  it('chooses the game of last time first and tags it (ST-C-REVIEW-GAME-PICKER-LAST-GAME)', () => {
    renderWithIntl(<ReviewGamePicker count={14} lastGame="guess" onStart={vi.fn()} />)
    expect(screen.getByRole('heading', { name: 'Ôn 14 thẻ bằng cách nào?' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Đoán.*Lần trước/ })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Bắt đầu với Đoán' })).toBeInTheDocument()
  })

  it('paints the four game tiles in the vocab paper and tells them apart by icon and name, not by colour (M24 P4, WCAG 1.4.1)', () => {
    const { container } = renderWithIntl(<ReviewGamePicker count={3} lastGame={null} onStart={vi.fn()} />)
    const tiles = [...container.querySelectorAll('[data-part^="focusmain/game/gt"] > span[aria-hidden="true"]')]
    expect(tiles).toHaveLength(4)
    for (const tile of tiles) expect(tile).toHaveClass('bg-pillar-vocab', 'text-pillar-vocab-foreground')
    const icons = tiles.map((tile) => tile.querySelector('svg')?.getAttribute('class') ?? '')
    expect(new Set(icons).size).toBe(4)
    expect(screen.getAllByRole('button').filter((button) => button.getAttribute('aria-pressed') !== null).map((button) => button.textContent?.slice(0, 8))).toHaveLength(4)
  })

  it('starts the round with the game the learner picks (ACT-C-REVIEW-GAME-PICKER-PICK)', () => {
    const onStart = vi.fn()
    const { container } = renderWithIntl(<ReviewGamePicker count={3} lastGame={null} onStart={onStart} />)
    assertScreenContracts(container)
    fireEvent.click(screen.getByRole('button', { name: /Điền/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu với Điền' }))
    expect(onStart).toHaveBeenCalledWith('fill')
  })
})
